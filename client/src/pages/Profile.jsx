import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar, Field } from '../components/ui.jsx';
import { CAMPUS_NAME } from '../config/brand.js';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', bio: user.bio || '' });
  const [avatar, setAvatar] = useState(null);
  const [busy, setBusy] = useState(false);

  const preview = useMemo(() => (avatar ? URL.createObjectURL(avatar) : null), [avatar]);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const pickAvatar = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('Choose a JPG, PNG or WEBP image');
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be 5 MB or smaller');
    setAvatar(file);
  };

  const save = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast.error('Name must be at least 2 characters');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v.trim()));
    if (avatar) fd.append('avatar', avatar);
    setBusy(true);
    try {
      const res = await api.put('/auth/me', fd);
      setUser(res.data.user);
      setAvatar(null);
      toast.success('Profile saved');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <h1 className="font-display text-2xl font-extrabold text-ink">Your profile</h1>
      <p className="mb-6 mt-1 text-ink-soft">
        Renters and owners see your name, campus and bio.{' '}
        <Link className="link" to={`/users/${user._id}`}>
          View public profile
        </Link>
      </p>

      <form className="card flex flex-col gap-3.5" onSubmit={save}>
        <div className="mb-1 flex items-center gap-4">
          {preview ? (
            <img className="rounded-full object-cover" style={{ width: 72, height: 72 }} src={preview} alt="" />
          ) : (
            <Avatar user={user} size={72} />
          )}
          <label className="btn btn-outline btn-sm cursor-pointer">
            Change photo
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pickAvatar} hidden />
          </label>
          <span className="text-sm text-ink-soft">{user.email}</span>
        </div>
        <Field label="Full name">
          <input value={form.name} onChange={set('name')} maxLength={60} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone">
            <input type="tel" value={form.phone} onChange={set('phone')} maxLength={20} />
          </Field>
          <Field label="Campus">
            <input value={CAMPUS_NAME} disabled className="cursor-not-allowed opacity-75" />
          </Field>
        </div>
        <Field label="Bio">
          <textarea rows={3} value={form.bio} onChange={set('bio')} maxLength={500} />
        </Field>
        <div>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
