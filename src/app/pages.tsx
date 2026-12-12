export { InvitationEntry } from './OrganizationConsole';
import { useNavigate } from 'react-router';
import { WorkspaceRecords } from './WorkspaceRecords';
import { PersonalProfile } from '../components/settings/PersonalProfile';
export function DashboardPage() { return <WorkspaceRecords dashboard />; }
export function PatientsPage() { return <WorkspaceRecords />; }
export function PatientProfilePage() { return <WorkspaceRecords />; }
function FutureArea({label}: {label: string}) { const navigate = useNavigate(); return <div className="workspace-page space-y-4"><h1 className="text-2xl font-bold">{label}</h1><p>This capability is not available in the initial release.</p><button className="btn-secondary" onClick={()=>navigate('/app')}>Back to my workspace</button></div>; }
export function DepartmentsPage() { return <FutureArea label="Organization departments" />; }
export function DepartmentDetailPage() { return <DepartmentsPage />; }
export function DepartmentFolderPage() { return <FutureArea label="Organization files" />; }
export function PublicFoldersPage() { return <FutureArea label="Public folders — future capability" />; }
export function PublicFolderPage() { return <PublicFoldersPage />; }
export { WorkspaceActivity as ActivityPage } from './WorkspaceActivity';
export function SettingsPage() { return <PersonalProfile />; }
export function PlaceholderPage() { return <FutureArea label="Page unavailable" />; }
