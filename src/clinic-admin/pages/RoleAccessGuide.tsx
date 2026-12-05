import React from 'react';
import { RoleAccessGuide as SharedRoleAccessGuide } from '@/shared/components/access/RoleAccessGuide';

export function RoleAccessGuide() {
  return <SharedRoleAccessGuide scope="clinic-only" />;
}

export default RoleAccessGuide;
