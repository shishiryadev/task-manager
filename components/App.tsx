'use client';
import { Gate } from './eco/cloud';
import Screens from './eco/screens';
import './eco/eco.css';
import './eco/cloud.css';

const intro = { app: 'Planline' as const, theme: 'planline', promise: 'From what was said to what gets built.', steps: ['Paste client notes', 'Review drafted stories', 'Plan the sprint'], color: '#0f6b62', aurora: '#9fe3d6' };
export default function App(p: { url: string; dbKey: string }) {
  return <Gate {...p} intro={intro}><Screens /></Gate>;
}
