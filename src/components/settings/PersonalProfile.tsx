import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
export function PersonalProfile() {
  const { user, saveProfile, resetPassword } = useAuth();
  const [name, setName] = useState(user?.displayName || '');
  const [picture, setPicture] = useState<string | null>(user?.photoData || null);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState('');
  const generation = useRef(0);
  useEffect(() => { setName(user?.displayName || ''); setPicture(user?.photoData || null); }, [user?.uid, user?.displayName, user?.photoData]);
  const dirty = name !== user?.displayName || picture !== (user?.photoData || null);
  async function choose(file?: File) {
    if (!file) return;
    const revision = ++generation.current;
    setMessage('');
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) { setMessage('Choose a JPG, PNG or WebP image up to 2 MB.'); return; }
    setReading(true);
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      if (img.width * img.height > 25000000) throw new Error('Choose an image smaller than 25 megapixels.');
      const canvas = document.createElement('canvas'); const scale = Math.min(1, 256 / Math.max(img.width,img.height)); canvas.width = Math.max(1,Math.round(img.width*scale)); canvas.height = Math.max(1,Math.round(img.height*scale));
      const context = canvas.getContext('2d'); if (!context) throw new Error('Image processing unavailable. Try another browser.'); context.drawImage(img,0,0,canvas.width,canvas.height);
      const data = canvas.toDataURL('image/jpeg',0.85); if (data.length > 200000) throw new Error('Choose a simpler or smaller picture.');
      if (revision === generation.current) setPicture(data);
    } catch (e) { if (revision === generation.current) setMessage((e as Error).message || 'Unable to read this image. Choose another.'); }
    finally { URL.revokeObjectURL(url); if (revision === generation.current) setReading(false); }
  }
  async function save(event: React.FormEvent) { event.preventDefault(); setBusy(true); setMessage(''); try { await saveProfile(name, picture); setMessage('Profile saved.'); } catch (e) { setMessage((e as Error).message || 'Profile could not be saved. Try again.'); } finally { setBusy(false); } }
  return <section className="workspace-page page-profile space-y-6"><header className="space-y-3"><h1 className="text-3xl font-bold">My profile</h1><p className="text-gray-400">Your account profile is shared across your workspaces. Editing it does not change your role or organization.</p></header><form onSubmit={save} className="glass-card p-6 space-y-5">
    <div className="flex items-center gap-4">{picture ? <img src={picture} alt="Profile preview" className="w-20 h-20 rounded-full object-cover" /> : <div className="w-20 h-20 rounded-full bg-white/10 flex items-center justify-center" aria-label="No profile picture">{name.slice(0,1).toUpperCase()}</div>}<span>{reading ? 'Preparing preview…' : dirty ? 'Unsaved changes' : 'Saved profile'}</span></div>
    <label className="block">Profile picture (optional)<input className="block mt-2 max-w-full" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || reading} onChange={e => { choose(e.target.files?.[0]); e.target.value=''; }} /></label><p className="text-sm text-gray-400">JPG, PNG or WebP up to 2 MB. Pictures are resized to 256 pixels and saved to your account only when you save changes.</p><button type="button" className="btn-secondary" disabled={!picture || busy || reading} onClick={() => setPicture(null)}>Remove picture</button>
    <label className="block">Display name<input className="input-field mt-1" required maxLength={160} value={name} disabled={busy} onChange={e => setName(e.target.value)} /></label><label className="block">Account email<input className="input-field mt-1" value={user?.email || ''} readOnly /></label><p className="text-sm text-gray-400">Email changes are not supported here. Your verified sign-in address is unchanged.</p>
    <div className="flex gap-3"><button disabled={!dirty || busy || reading} className="btn-primary">{busy ? 'Saving…' : 'Save changes'}</button><button type="button" disabled={busy || !dirty} className="btn-secondary" onClick={() => { generation.current++; setReading(false); setName(user?.displayName || ''); setPicture(user?.photoData || null); setMessage('Changes cancelled.'); }}>Cancel</button></div>
  </form><p role="status" aria-live="polite">{message}</p><button className="btn-secondary" disabled={busy} onClick={async () => { setBusy(true); try { await resetPassword(user!.email); setMessage('Password reset requested. Check your email.'); } catch { setMessage('Unable to request a password reset. Try again.'); } finally { setBusy(false); } }}>Send password reset email</button></section>;
}
