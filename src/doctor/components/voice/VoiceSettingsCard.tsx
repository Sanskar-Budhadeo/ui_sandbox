import React from 'react';
import { Mic, Volume2, Zap, HelpCircle, Timer, Hand } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useVoiceControl } from '@/doctor/contexts/VoiceControlContext';
import { getCommandsByCategory } from '@/doctor/config/voiceCommands';

export function VoiceSettingsCard() {
  const { 
    settings, 
    updateSettings, 
    isSupported, 
    state, 
    speak, 
    triggerListening,
    setShowOverlay 
  } = useVoiceControl();

  const commands = getCommandsByCategory();

  if (!isSupported) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mic className="h-5 w-5" />
            Voice Control
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-muted-foreground">
            <p>Voice control is not supported in your browser.</p>
            <p className="text-sm mt-2">Try using Chrome, Edge, or Safari.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const handleTestVoice = () => {
    speak("Voice control is working correctly. Say hey medikno to activate.");
  };

  const silenceOptions = [
    { value: 1000, label: '1 second (fast)' },
    { value: 1500, label: '1.5 seconds (default)' },
    { value: 2000, label: '2 seconds' },
    { value: 2500, label: '2.5 seconds' },
    { value: 3000, label: '3 seconds (slow)' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mic className="h-5 w-5" />
          Voice Control
          {settings.enabled && (
            <Badge variant="outline" className="ml-2 text-scoring-excellent border-scoring-excellent">
              Active
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Enable/Disable */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="voice-enabled" className="text-base">Enable Voice Control</Label>
            <p className="text-sm text-muted-foreground">
              Use voice commands to navigate the app
            </p>
          </div>
          <Switch
            id="voice-enabled"
            checked={settings.enabled}
            onCheckedChange={(checked) => updateSettings({ enabled: checked })}
          />
        </div>

        <Separator />

        {/* Wake Word */}
        <div className="space-y-2">
          <Label>Wake Word</Label>
          <Select 
            value={settings.wakeWord} 
            onValueChange={(value) => updateSettings({ wakeWord: value })}
            disabled={!settings.enabled || settings.pushToTalk}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hey medikno">Hey Medikno</SelectItem>
              <SelectItem value="ok doctor">OK Doctor</SelectItem>
              <SelectItem value="hey doctor">Hey Doctor</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Say this phrase to activate voice commands
          </p>
        </div>

        {/* Push-to-Talk Mode */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="push-to-talk" className="text-base flex items-center gap-2">
              <Hand className="h-4 w-4" />
              Push-to-Talk Mode
            </Label>
            <p className="text-sm text-muted-foreground">
              Hold the mic button to speak instead of using wake word
            </p>
          </div>
          <Switch
            id="push-to-talk"
            checked={settings.pushToTalk}
            onCheckedChange={(checked) => updateSettings({ pushToTalk: checked })}
            disabled={!settings.enabled}
          />
        </div>

        {/* Silence Threshold */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Timer className="h-4 w-4" />
            Silence Detection Threshold
          </Label>
          <Select 
            value={settings.silenceThreshold.toString()} 
            onValueChange={(value) => updateSettings({ silenceThreshold: parseInt(value) })}
            disabled={!settings.enabled}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {silenceOptions.map(option => (
                <SelectItem key={option.value} value={option.value.toString()}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            How long to wait after you stop speaking before processing
          </p>
        </div>

        {/* Voice Confirmation */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="voice-confirmation" className="text-base">Voice Confirmation</Label>
            <p className="text-sm text-muted-foreground">
              Speak back confirmation after commands
            </p>
          </div>
          <Switch
            id="voice-confirmation"
            checked={settings.confirmationEnabled}
            onCheckedChange={(checked) => updateSettings({ confirmationEnabled: checked })}
            disabled={!settings.enabled}
          />
        </div>

        {/* Volume */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2">
              <Volume2 className="h-4 w-4" />
              Voice Volume
            </Label>
            <span className="text-sm text-muted-foreground">{Math.round(settings.volume * 100)}%</span>
          </div>
          <Slider
            value={[settings.volume]}
            onValueChange={([value]) => updateSettings({ volume: value })}
            min={0}
            max={1}
            step={0.1}
            disabled={!settings.enabled}
          />
        </div>

        {/* Speech Rate */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2">
              <Zap className="h-4 w-4" />
              Speech Rate
            </Label>
            <span className="text-sm text-muted-foreground">{settings.speechRate}x</span>
          </div>
          <Slider
            value={[settings.speechRate]}
            onValueChange={([value]) => updateSettings({ speechRate: value })}
            min={0.5}
            max={2}
            step={0.1}
            disabled={!settings.enabled}
          />
        </div>

        <Separator />

        {/* Test & Help Buttons */}
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={handleTestVoice}
            disabled={!settings.enabled}
            className="flex-1"
          >
            <Volume2 className="h-4 w-4 mr-2" />
            Test Voice
          </Button>
          <Button 
            variant="outline" 
            onClick={() => triggerListening()}
            disabled={!settings.enabled || state !== 'idle'}
            className="flex-1"
          >
            <Mic className="h-4 w-4 mr-2" />
            Trigger Manually
          </Button>
        </div>

        <Button 
          variant="ghost" 
          className="w-full"
          onClick={() => setShowOverlay(true)}
        >
          <HelpCircle className="h-4 w-4 mr-2" />
          View All Commands ({commands.navigation.length + commands.actions.length + commands.scroll.length})
        </Button>
      </CardContent>
    </Card>
  );
}
