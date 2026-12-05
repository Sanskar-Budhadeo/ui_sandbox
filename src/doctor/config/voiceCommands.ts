// Voice Command Registry for Doctor Interface
export interface VoiceCommand {
  patterns: string[];
  action: 'navigate' | 'action' | 'scroll' | 'help';
  route?: string;
  actionType?: string;
  confirmation: string;
}

export const voiceCommands: VoiceCommand[] = [
  // Dashboard & Workflow
  {
    patterns: ['go to dashboard', 'show dashboard', 'home', 'dashboard', 'main page', 'go home'],
    action: 'navigate',
    route: '/doctor',
    confirmation: 'Opening dashboard'
  },
  {
    patterns: ['new session', 'start session', 'create session', 'start new session', 'begin session'],
    action: 'navigate',
    route: '/doctor/new-session',
    confirmation: 'Starting new session'
  },
  {
    patterns: ['pending approvals', 'show approvals', 'approvals', 'treatment approvals'],
    action: 'navigate',
    route: '/doctor/approvals',
    confirmation: 'Opening pending approvals'
  },

  // Patient Management
  {
    patterns: ['show patients', 'patient list', 'my patients', 'patients', 'view patients', 'open patients'],
    action: 'navigate',
    route: '/doctor/patients',
    confirmation: 'Opening patient list'
  },
  {
    patterns: ['show sessions', 'session list', 'sessions', 'view sessions', 'all sessions'],
    action: 'navigate',
    route: '/doctor/sessions',
    confirmation: 'Opening sessions'
  },
  {
    patterns: ['open kiosk', 'kiosk mode', 'start kiosk', 'launch kiosk', 'kiosk'],
    action: 'navigate',
    route: '/doctor/kiosk',
    confirmation: 'Opening kiosk mode'
  },
  {
    patterns: ['show calendar', 'open calendar', 'calendar', 'schedule', 'my schedule', 'appointments'],
    action: 'navigate',
    route: '/doctor/calendar',
    confirmation: 'Opening calendar'
  },

  // Procedures
  {
    patterns: ['check in patient', 'patient check in', 'check in', 'procedure check in'],
    action: 'navigate',
    route: '/doctor/procedures/checkin',
    confirmation: 'Opening patient check-in'
  },
  {
    patterns: ['manage procedures', 'procedure list', 'procedures', 'view procedures'],
    action: 'navigate',
    route: '/doctor/procedures/manage',
    confirmation: 'Opening procedure management'
  },
  {
    patterns: ['book procedure', 'new procedure', 'schedule procedure', 'create procedure'],
    action: 'navigate',
    route: '/doctor/procedures/book',
    confirmation: 'Opening procedure booking'
  },
  {
    patterns: ['show reminders', 'procedure reminders', 'reminders', 'patient reminders'],
    action: 'navigate',
    route: '/doctor/procedures/reminders',
    confirmation: 'Opening reminders'
  },

  // Analytics & Reports
  {
    patterns: ['show reports', 'my reports', 'view reports', 'reports', 'analytics'],
    action: 'navigate',
    route: '/doctor/reports',
    confirmation: 'Opening reports'
  },
  {
    patterns: ['ai feedback', 'show feedback', 'feedback', 'model feedback'],
    action: 'navigate',
    route: '/doctor/ai-feedback',
    confirmation: 'Opening AI feedback'
  },
  {
    patterns: ['prescriptions', 'show prescriptions', 'my prescriptions', 'prescription list'],
    action: 'navigate',
    route: '/doctor/prescriptions',
    confirmation: 'Opening prescriptions'
  },

  // Marketing
  {
    patterns: ['social posts', 'marketing', 'social media', 'create post'],
    action: 'navigate',
    route: '/doctor/marketing',
    confirmation: 'Opening marketing'
  },

  // Settings
  {
    patterns: ['settings', 'preferences', 'my settings', 'open settings', 'configuration'],
    action: 'navigate',
    route: '/doctor/settings',
    confirmation: 'Opening settings'
  },

  // Action Commands
  {
    patterns: ['sign out', 'log out', 'logout', 'sign off'],
    action: 'action',
    actionType: 'signout',
    confirmation: 'Signing out'
  },
  {
    patterns: ['go back', 'back', 'previous page', 'go to previous'],
    action: 'action',
    actionType: 'back',
    confirmation: 'Going back'
  },
  {
    patterns: ['refresh', 'reload', 'refresh page'],
    action: 'action',
    actionType: 'refresh',
    confirmation: 'Refreshing page'
  },

  // Scroll Commands
  {
    patterns: ['scroll down', 'page down', 'down'],
    action: 'scroll',
    actionType: 'down',
    confirmation: 'Scrolling down'
  },
  {
    patterns: ['scroll up', 'page up', 'up'],
    action: 'scroll',
    actionType: 'up',
    confirmation: 'Scrolling up'
  },
  {
    patterns: ['scroll to top', 'go to top', 'top of page'],
    action: 'scroll',
    actionType: 'top',
    confirmation: 'Scrolling to top'
  },

  // Help
  {
    patterns: ['help', 'what can i say', 'commands', 'show commands', 'voice commands'],
    action: 'help',
    confirmation: 'Here are the available commands'
  },
  {
    patterns: ['stop listening', 'pause', 'stop', 'mute', 'disable voice'],
    action: 'action',
    actionType: 'stop',
    confirmation: 'Voice control paused'
  }
];

// Fuzzy match function to find best matching command
export function findMatchingCommand(transcript: string): VoiceCommand | null {
  const normalizedTranscript = transcript.toLowerCase().trim();
  
  // Exact match first
  for (const command of voiceCommands) {
    for (const pattern of command.patterns) {
      if (normalizedTranscript === pattern) {
        return command;
      }
    }
  }
  
  // Partial/contains match
  for (const command of voiceCommands) {
    for (const pattern of command.patterns) {
      if (normalizedTranscript.includes(pattern) || pattern.includes(normalizedTranscript)) {
        return command;
      }
    }
  }
  
  // Word overlap match (fuzzy)
  const transcriptWords = normalizedTranscript.split(' ').filter(w => w.length > 2);
  let bestMatch: VoiceCommand | null = null;
  let bestScore = 0;
  
  for (const command of voiceCommands) {
    for (const pattern of command.patterns) {
      const patternWords = pattern.split(' ').filter(w => w.length > 2);
      const overlap = transcriptWords.filter(w => patternWords.some(pw => pw.includes(w) || w.includes(pw)));
      const score = overlap.length / Math.max(patternWords.length, 1);
      
      if (score > bestScore && score >= 0.5) {
        bestScore = score;
        bestMatch = command;
      }
    }
  }
  
  return bestMatch;
}

// Get available commands grouped by category
export function getCommandsByCategory() {
  return {
    navigation: voiceCommands.filter(c => c.action === 'navigate'),
    actions: voiceCommands.filter(c => c.action === 'action'),
    scroll: voiceCommands.filter(c => c.action === 'scroll'),
    help: voiceCommands.filter(c => c.action === 'help')
  };
}
