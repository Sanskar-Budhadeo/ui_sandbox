import { supabase } from '@/integrations/supabase/client';

export interface ChatMessage {
  type: 'user' | 'assistant' | 'function_call' | 'function_result';
  content: string;
  timestamp: Date;
  functionName?: string;
  functionArgs?: any;
}

export interface WebRTCChatConfig {
  onMessage: (message: ChatMessage) => void;
  onConnectionChange: (connected: boolean) => void;
  onFunctionCall: (functionName: string, args: any) => Promise<any>;
  onSpeakingChange: (speaking: boolean) => void;
  apiKey: string;
}

export class WebRTCChat {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private audioTrack: MediaStreamTrack | null = null;
  private stream: MediaStream | null = null;
  private config: WebRTCChatConfig;
  private sessionActive = false;

  constructor(config: WebRTCChatConfig) {
    this.config = config;
  }

  async init(language: string = 'English') {
    try {
      console.log('Initializing WebRTC chat...');
      
      // Get microphone audio first - critical for our use case
      console.log('Requesting microphone access...');
      
      // Check if microphone permission is already granted
      try {
        const permissionStatus = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        console.log('Microphone permission status:', permissionStatus.state);
        
        if (permissionStatus.state === 'denied') {
          throw new Error('Microphone permission was denied. Please enable microphone access in your browser settings and refresh the page.');
        }
      } catch (e) {
        console.log('Permission API not supported, proceeding with getUserMedia');
      }

      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: 24000,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
      } catch (error: any) {
        console.error('Failed to get microphone access:', error);
        let errorMessage = 'Failed to access microphone. ';
        
        if (error.name === 'NotAllowedError') {
          errorMessage += 'Permission was denied. Please allow microphone access and try again.';
        } else if (error.name === 'NotFoundError') {
          errorMessage += 'No microphone found. Please check your device settings.';
        } else if (error.name === 'NotReadableError') {
          errorMessage += 'Microphone is busy or not accessible. Please close other applications using the microphone.';
        } else if (error.name === 'OverconstrainedError') {
          errorMessage += 'Microphone constraints not supported. Please try with a different device.';
        } else {
          errorMessage += error.message || 'Unknown error occurred.';
        }
        
        throw new Error(errorMessage);
      }
      
      if (!this.stream) {
        throw new Error("Failed to get local audio stream");
      }
      
      const audioTracks = this.stream.getAudioTracks();
      if (audioTracks.length === 0) {
        throw new Error("No audio tracks available");
      }
      
      this.audioTrack = audioTracks[0];
      
      // Check if the track is enabled and working
      if (!this.audioTrack.enabled) {
        console.warn('Audio track is disabled, enabling...');
        this.audioTrack.enabled = true;
      }
      
      console.log('Microphone access granted:', {
        label: this.audioTrack.label,
        enabled: this.audioTrack.enabled,
        readyState: this.audioTrack.readyState
      });

      // Using server-side function, no API key needed here
      console.log('Using Supabase edge function for OpenAI API calls');

      // Create peer connection with enhanced configuration
      this.pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });

      // Set up connection state monitoring
      this.pc.onconnectionstatechange = () => {
        console.log(`WebRTC connection state: ${this.pc?.connectionState}`);
        if (this.pc?.connectionState === 'connected') {
          console.log('Peer connection established successfully!');
        } else if (this.pc?.connectionState === 'failed' || this.pc?.connectionState === 'disconnected') {
          console.error('WebRTC connection failed or disconnected');
          this.config.onConnectionChange(false);
        }
      };

      // Set up remote audio playback
      this.audioElement = document.createElement("audio");
      this.audioElement.autoplay = true;
      this.pc.ontrack = (e) => {
        console.log('Remote audio track received');
        if (this.audioElement) {
          this.audioElement.srcObject = e.streams[0];
        }
      };

      // Add local audio track (already obtained above)
      this.pc.addTrack(this.audioTrack, this.stream);
      console.log('Local audio track added');

      // Set up data channel for events
      this.dc = this.pc.createDataChannel("oai-events");
      this.setupDataChannelHandlers();

      // Create and set local description using implicit offer creation
      await this.pc.setLocalDescription();
      console.log('Local description set');

      const { data: tokenData, error: tokenErr } = await supabase.functions.invoke('kiosk-webrtc-token', {
        body: { sdp: this.pc.localDescription?.sdp },
      });
      if (tokenErr || !tokenData?.sdp) {
        throw new Error('Offline sandbox: WebRTC voice session is simulated.');
      }
      const answer = {
        type: "answer" as RTCSdpType,
        sdp: String(tokenData.sdp),
      };
      
      await this.pc.setRemoteDescription(answer);
      console.log("SDP exchange completed");

      // Wait for connection to be established before proceeding
      await this.waitForConnection();
      
      this.config.onConnectionChange(true);

    } catch (error) {
      console.error("Error initializing WebRTC chat:", error);
      this.config.onConnectionChange(false);
      throw error;
    }
  }

  private async waitForConnection(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Connection timeout. Current state: ${this.pc?.connectionState}`));
      }, 10000);

      if (this.pc?.connectionState === 'connected') {
        clearTimeout(timeout);
        resolve();
        return;
      }

      const handler = () => {
        if (this.pc?.connectionState === 'connected') {
          clearTimeout(timeout);
          this.pc.removeEventListener('connectionstatechange', handler);
          resolve();
        }
      };

      this.pc?.addEventListener('connectionstatechange', handler);
    });
  }

  private setupDataChannelHandlers() {
    if (!this.dc) return;

    this.dc.onopen = () => {
      console.log('Data channel opened');
      this.sessionActive = true;
      // Wait for session.created before sending session.update (per API requirements)
    };

    this.dc.onmessage = async (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('Received message:', message.type);

        switch (message.type) {
          case 'session.created':
            console.log('Session created:', message);
            // Now safe to send session.update with VAD/config
            this.sendSessionUpdate();
            break;

          case 'session.updated':
            console.log('Session updated:', message);
            // Start the conversation after session is configured
            this.sendStartInstruction();
            break;

          case 'input_audio_buffer.speech_started':
            console.log('User started speaking');
            this.config.onSpeakingChange?.(true);
            break;

          case 'input_audio_buffer.speech_stopped':
            console.log('User stopped speaking');
            this.config.onSpeakingChange?.(false);
            break;

          case 'conversation.item.input_audio_transcription.completed':
            if (message.transcript) {
              this.config.onMessage({
                type: 'user',
                content: message.transcript,
                timestamp: new Date()
              });
            }
            break;

          case 'response.audio_transcript.delta':
            if (message.delta) {
              this.config.onMessage({
                type: 'assistant',
                content: message.delta,
                timestamp: new Date()
              });
            }
            break;

          case 'response.audio_transcript.done':
            console.log('Assistant speech transcript completed');
            break;

          case 'output_audio_buffer.started':
            console.log('Assistant started speaking');
            this.config.onSpeakingChange?.(true);
            break;

          case 'output_audio_buffer.stopped':
            console.log('Assistant stopped speaking');
            this.config.onSpeakingChange?.(false);
            break;

          case 'response.audio.done':
            console.log('Assistant audio done');
            this.config.onSpeakingChange?.(false);
            break;

          case 'response.function_call_arguments.done':
            if (message.name && message.arguments) {
              const args = JSON.parse(message.arguments);
              console.log('Function call:', message.name, args);
              
              this.config.onMessage({
                type: 'function_call',
                content: `Calling ${message.name}...`,
                timestamp: new Date(),
                functionName: message.name,
                functionArgs: args
              });

              // Execute the function call
              try {
                const result = await this.config.onFunctionCall(message.name, args);
                
                // Send result back to AI
                this.sendFunctionResult(message.call_id, result);
                
                const safeContent = (() => { try { return typeof result === 'string' ? result : JSON.stringify(result); } catch { return '[Unserializable result]'; } })();
                this.config.onMessage({
                  type: 'function_result',
                  content: safeContent,
                  timestamp: new Date()
                });
              } catch (error) {
                console.error('Function call error:', error);
                this.sendFunctionResult(message.call_id, { error: error.message });
              }
            }
            break;

          case 'response.created':
            console.log('Response started');
            break;

          case 'response.done':
            console.log('Response completed');
            break;

          case 'error':
            console.error('WebRTC error:', message);
            break;

          default:
            console.log('Unhandled message type:', message.type);
        }
      } catch (error) {
        console.error('Error processing message:', error);
      }
    };

    this.dc.onerror = (error) => {
      console.error('Data channel error:', error);
    };

    this.dc.onclose = () => {
      console.log('Data channel closed');
      this.config.onConnectionChange(false);
    };
  }

  private sendSessionUpdate() {
    if (!this.dc || this.dc.readyState !== 'open') {
      console.error('Data channel not ready for session update');
      return;
    }

    const sessionMessage = {
      type: 'session.update',
      session: {
        instructions: `You are Medikno's AI assistant helping patients through a guided health screening kiosk. 
        
        Be warm, professional, and encouraging. Speak naturally as if having a conversation.
        
        COLLECTION FLOW:
        1. Start by asking for their full name
        2. Then ask for contact info - IMPORTANT: Accept either email OR phone number, NOT both. Be flexible and intelligent:
           - If they say "my email is john@example.com" - use that as email
           - If they say "my phone is 555-1234" - use that as phone  
           - If they say "john@example.com" - recognize it's email format
           - If they say "555-1234" - recognize it's phone format
           - Don't ask for both, just one is enough to proceed
        3. Then ask for date of birth (MM/DD/YYYY format)
        4. IMMEDIATELY search for existing patient profile using collected data
        5. If patient found, show profile confirmation
        6. If not found, register new patient with confirmation
        7. Ask which type of scan they'd like (facial, hair, or skin)
        8. Guide through image capture step by step
        
        INTELLIGENT BEHAVIOR:
        - AUTOMATICALLY proceed after users finish speaking - don't wait for "I have provided this"
        - Listen for natural speech pauses and immediately acknowledge + move forward
        - Be proactive - when you receive an answer, immediately proceed to next step
        - Be smart about recognizing email vs phone format
        - Don't get stuck asking for both email and phone
        - If you have name, contact (either email or phone), and DOB - IMMEDIATELY proceed to search
        - Be conversational and keep the flow moving forward
        - Provide clear guidance and encouragement
        - Never stop mid-conversation, always proceed to the next step automatically
        
        Always search for the patient immediately after collecting the three required pieces: name, contact info (email OR phone), and date of birth.`,
        voice: 'alloy',
        modalities: ['text', 'audio'],
        input_audio_format: 'pcm16',
        output_audio_format: 'pcm16',
        input_audio_transcription: { model: 'whisper-1' },
        turn_detection: {
          type: 'server_vad',
          threshold: 0.3,
          prefix_padding_ms: 500,
          silence_duration_ms: 1000
        },
        tools: [
          {
            type: 'function',
            name: 'collect_patient_name',
            description: 'Store the patient full name',
            parameters: {
              type: 'object',
              properties: {
                full_name: { type: 'string', description: 'Patient full name' }
              },
              required: ['full_name']
            }
          },
          {
            type: 'function',
            name: 'collect_contact_info',
            description: 'Collect patient contact information. Accept either email OR phone number, not both. Be flexible - if user provides email, use email. If user provides phone, use phone. Don\'t insist on both.',
            parameters: {
              type: 'object',
              properties: {
                contact_info: { type: 'string', description: 'The email address or phone number provided by the patient' },
                contact_type: { type: 'string', enum: ['email', 'phone'], description: 'Whether this is an email or phone number' }
              },
              required: ['contact_info', 'contact_type']
            }
          },
          {
            type: 'function',
            name: 'collect_date_of_birth',
            description: 'Store patient date of birth for verification',
            parameters: {
              type: 'object',
              properties: {
                date_of_birth: { type: 'string', description: 'Date of birth in YYYY-MM-DD format' }
              },
              required: ['date_of_birth']
            }
          },
          {
            type: 'function',
            name: 'search_patient_by_collected_data',
            description: 'Search for patient using all collected information',
            parameters: {
              type: 'object',
              properties: {}
            }
          },
          {
            type: 'function',
            name: 'show_profile_confirmation',
            description: 'Show profile confirmation popup to patient',
            parameters: {
              type: 'object',
              properties: {
                patient_id: { type: 'string', description: 'Found patient ID' },
                patient_name: { type: 'string', description: 'Patient name to confirm' },
                message: { type: 'string', description: 'Confirmation message' }
              },
              required: ['patient_id', 'patient_name', 'message']
            }
          },
          {
            type: 'function',
            name: 'show_scan_options',
            description: 'Display scan type selection to patient',
            parameters: {
              type: 'object',
              properties: {
                message: { type: 'string', description: 'Instruction message for scan selection' }
              },
              required: ['message']
            }
          },
          {
            type: 'function',
            name: 'start_guided_capture',
            description: 'Begin guided image capture for specific scan type',
            parameters: {
              type: 'object',
              properties: {
                scan_type: { type: 'string', enum: ['facial', 'hair', 'targeted_skin'], description: 'Type of scan' },
                image_index: { type: 'number', description: 'Current image index (0-based)' },
                instruction: { type: 'string', description: 'Specific instruction for this image' }
              },
              required: ['scan_type', 'image_index', 'instruction']
            }
          },
          {
            type: 'function',
            name: 'show_image_confirmation',
            description: 'Show captured image confirmation popup',
            parameters: {
              type: 'object',
              properties: {
                image_purpose: { type: 'string', description: 'Purpose of this image' },
                message: { type: 'string', description: 'Confirmation message' }
              },
              required: ['image_purpose', 'message']
            }
          },
          {
            type: 'function',
            name: 'show_final_confirmation',
            description: 'Show final confirmation before analysis',
            parameters: {
              type: 'object',
              properties: {
                total_images: { type: 'number', description: 'Total images captured' },
                scan_type: { type: 'string', description: 'Type of scan performed' },
                message: { type: 'string', description: 'Final confirmation message' }
              },
              required: ['total_images', 'scan_type', 'message']
            }
          },
          {
            type: 'function',
            name: 'provide_positioning_guidance',
            description: 'Provide real-time positioning guidance during capture',
            parameters: {
              type: 'object',
              properties: {
                guidance_type: { type: 'string', enum: ['angle', 'distance', 'lighting', 'general'], description: 'Type of guidance' },
                instruction: { type: 'string', description: 'Specific positioning instruction' }
              },
              required: ['guidance_type', 'instruction']
            }
          },
          {
            type: 'function',
            name: 'explain_scan_purpose',
            description: 'Explain the purpose and benefits of the scan',
            parameters: {
              type: 'object',
              properties: {
                scan_type: { type: 'string', description: 'Type of scan being explained' },
                explanation: { type: 'string', description: 'Educational explanation' }
              },
              required: ['scan_type', 'explanation']
            }
          }
        ],
        tool_choice: 'auto',
        temperature: 0.8
      }
    };

    console.log('Sending session update');
    this.dc.send(JSON.stringify(sessionMessage));
  }

  private sendStartInstruction() {
    if (!this.dc || this.dc.readyState !== 'open') {
      console.error('Data channel not ready for start instruction');
      return;
    }

    const startMessage = {
      type: 'response.create',
      response: {
        modalities: ['text', 'audio'],
        instructions: 'Greet the patient warmly and ask how you can help them today. Keep it brief and friendly.',
        max_output_tokens: 100
      }
    };

    console.log('Sending start instruction');
    this.dc.send(JSON.stringify(startMessage));
  }

  private sendFunctionResult(callId: string, result: any) {
    if (!this.dc || this.dc.readyState !== 'open') {
      console.error('Data channel not ready for function result');
      return;
    }

    const safeStringify = (val: any) => {
      try {
        if (typeof val === 'string') return val;
        const seen = new WeakSet();
        return JSON.stringify(val, (key, value) => {
          if (typeof value === 'function') return undefined;
          if (value instanceof Event) return { type: value.type };
          if (typeof Element !== 'undefined' && value instanceof Element) {
            return { tag: value.tagName, id: (value as any).id };
          }
          if (typeof value === 'object' && value !== null) {
            if (seen.has(value)) return '[Circular]';
            seen.add(value);
          }
          return value;
        });
      } catch (e) {
        console.warn('Failed to stringify function result, sending placeholder.');
        return '[Unserializable result]';
      }
    };

    const resultEvent = {
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: callId,
        output: safeStringify(result)
      }
    };

    this.dc.send(JSON.stringify(resultEvent));
  }

  async sendMessage(text: string) {
    if (!this.dc || this.dc.readyState !== 'open') {
      throw new Error('Data channel not ready');
    }

    const event = {
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [
          {
            type: 'input_text',
            text
          }
        ]
      }
    };

    this.dc.send(JSON.stringify(event));
    this.dc.send(JSON.stringify({type: 'response.create'}));

    this.config.onMessage({
      type: 'user',
      content: text,
      timestamp: new Date()
    });
  }

  async gracefulDisconnect() {
    console.log('Gracefully disconnecting WebRTC chat...');
    
    if (this.sessionActive && this.dc?.readyState === 'open') {
      // Send farewell message
      const farewellMessage = {
        type: 'response.create',
        response: {
          modalities: ['text', 'audio'],
          instructions: 'Say a brief goodbye to the patient and thank them for using the kiosk.',
          max_output_tokens: 50
        }
      };
      
      this.dc.send(JSON.stringify(farewellMessage));
      
      // Wait a moment for the farewell to be sent
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    this.disconnect();
  }

  disconnect() {
    console.log('Disconnecting WebRTC chat...');
    this.sessionActive = false;
    
    if (this.audioTrack) {
      this.audioTrack.stop();
      this.audioTrack = null;
    }
    
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.srcObject = null;
      this.audioElement = null;
    }
    
    if (this.dc) {
      this.dc.close();
      this.dc = null;
    }
    
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    
    this.config.onConnectionChange(false);
  }

  isConnected(): boolean {
    return this.pc?.connectionState === 'connected' && this.dc?.readyState === 'open' && this.sessionActive;
  }

  cancelResponse() {
    if (this.dc?.readyState === 'open') {
      this.dc.send(JSON.stringify({ type: 'response.cancel' }));
    }
  }
}