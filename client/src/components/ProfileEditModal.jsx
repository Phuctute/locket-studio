import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, X } from "lucide-react";

export default function ProfileEditModal({
  open,
  onClose,
  user,
  onSaveProfile,
  onUploadAvatar,
}) {
  const fileRef = useRef(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    const parts = String(user.displayName || "").trim().split(/\s+/);
    setFirstName(parts[0] || "");
    setLastName(parts.slice(1).join(" "));
    setBirthdate("");
  }, [open, user]);

  if (!open || !user) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!firstName.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        birthdate: birthdate.trim() || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      await onUploadAvatar(file);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="theme-card w-full max-w-sm rounded-[28px] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Chỉnh sửa hồ sơ</h2>
          <button type="button" onClick={onClose} className="theme-pill rounded-full p-2">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex flex-col items-center gap-2">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="relative h-20 w-20 overflow-hidden rounded-full ring-2 ring-[#FFD233]"
          >
            {user.profilePicture ? (
              <img src={user.profilePicture} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="theme-pill flex h-full w-full items-center justify-center text-2xl font-bold">
                {(user.displayName || "T")[0].toUpperCase()}
              </div>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
            </span>
          </button>
          <p className="theme-muted text-[11px]">Chạm để đổi ảnh đại diện</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="theme-muted mb-1 block text-xs font-medium">Họ / Tên đầu</label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
              className="theme-input w-full rounded-xl px-3 py-2 text-sm outline-none"
            />
          </div>
          <div>
            <label className="theme-muted mb-1 block text-xs font-medium">Tên sau</label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="theme-input w-full rounded-xl px-3 py-2 text-sm outline-none"
            />
          </div>
          <div>
            <label className="theme-muted mb-1 block text-xs font-medium">Ngày sinh (tuỳ chọn)</label>
            <input
              type="date"
              value={birthdate}
              onChange={(e) => setBirthdate(e.target.value)}
              className="theme-input w-full rounded-xl px-3 py-2 text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="theme-accent-btn flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-bold disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Lưu thay đổi
          </button>
        </form>
      </div>
    </div>
  );
}
