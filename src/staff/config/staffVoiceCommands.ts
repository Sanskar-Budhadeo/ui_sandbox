import { VoiceCommand } from '@/contexts/VoiceNavigationContext';

export const staffVoiceCommands: VoiceCommand[] = [
  // Dashboard
  { patterns: ['dashboard', 'go to dashboard', 'home', 'main page'], action: 'navigate', route: '/staff/calendar', confirmation: 'Opening staff calendar' },

  // Quick Actions
  { patterns: ['quick register', 'register patient', 'new patient'], action: 'navigate', route: '/staff/quick-register', confirmation: 'Opening quick registration' },
  { patterns: ['calendar', 'show calendar', 'schedule'], action: 'navigate', route: '/staff/calendar', confirmation: 'Opening calendar' },
  { patterns: ['appointments', 'show appointments', 'appointment scheduler'], action: 'navigate', route: '/staff/appointments', confirmation: 'Opening appointments' },
  { patterns: ['daily tasks', 'tasks', 'my tasks', 'task list'], action: 'navigate', route: '/staff/tasks', confirmation: 'Opening daily tasks' },

  // Stations
  { patterns: ['front desk', 'reception', 'go to front desk'], action: 'navigate', route: '/staff/front-desk', confirmation: 'Opening front desk' },
  { patterns: ['customer support', 'support', 'support dashboard'], action: 'navigate', route: '/staff/support', confirmation: 'Opening customer support' },
  { patterns: ['paramedic', 'paramedic station', 'vitals'], action: 'navigate', route: '/staff/paramedic', confirmation: 'Opening paramedic station' },
  { patterns: ['nurse station', 'nurse', 'nursing'], action: 'navigate', route: '/staff/nurse', confirmation: 'Opening nurse station' },
  { patterns: ['lab portal', 'lab', 'laboratory'], action: 'navigate', route: '/staff/lab', confirmation: 'Opening lab portal' },
  { patterns: ['pharmacy', 'dispensing', 'medications'], action: 'navigate', route: '/staff/pharmacy', confirmation: 'Opening pharmacy' },
  { patterns: ['billing', 'billing station', 'invoices'], action: 'navigate', route: '/staff/billing', confirmation: 'Opening billing' },
  { patterns: ['marketing', 'marketing dashboard', 'crm'], action: 'navigate', route: '/staff/marketing', confirmation: 'Opening marketing' },
  { patterns: ['branch admin', 'branch administration'], action: 'navigate', route: '/staff/branch-admin', confirmation: 'Opening branch admin' },

  // Utilities
  { patterns: ['wallet top up', 'wallet topup', 'top up'], action: 'navigate', route: '/staff/wallet-topup', confirmation: 'Opening wallet top-up' },
  { patterns: ['redemption', 'redeem', 'redemption center'], action: 'navigate', route: '/staff/redeem', confirmation: 'Opening redemption center' },
  { patterns: ['user guide', 'help guide', 'documentation'], action: 'navigate', route: '/staff/user-guide', confirmation: 'Opening user guide' },

  // Sign out
  { patterns: ['sign out', 'log out', 'logout', 'sign off'], action: 'action', actionType: 'signout', confirmation: 'Signing out' },
];
