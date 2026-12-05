export type PortalKind = 'clinic_admin' | 'doctor' | 'staff' | 'kiosk' | 'patient_app';

export type ScreenArchetype =
  | 'calendar'
  | 'booking_sheet'
  | 'collect_sheet'
  | 'edit_visit'
  | 'rx_dialog'
  | 'dermasheet'
  | 'table'
  | 'tabs'
  | 'form'
  | 'mobile';

export type PinKind =
  | 'button'
  | 'toggle'
  | 'list'
  | 'camera'
  | 'input'
  | 'tab'
  | 'card'
  | 'tile'
  | 'select';

export type Pin = {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  kind?: PinKind;
  value?: string;
};

export interface WalkStep {
  title: string;
  click: string;
  tip?: string;
  screen: number;
  pin: number;
}

export interface WalkScreen {
  name: string;
  portal?: PortalKind;
  activeNav?: string;
  archetype?: ScreenArchetype;
  chrome?: 'form' | 'calendar' | 'tabs' | 'table';
  tabs?: string[];
  activeTab?: number;
  subtitle?: string;
  pins: Pin[];
}

export interface Walkthrough {
  id: string;
  module: string;
  title: string;
  roles: string[];
  route?: string;
  screens: WalkScreen[];
  steps: WalkStep[];
}
