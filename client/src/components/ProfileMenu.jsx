import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, UserCircle } from 'lucide-react';
import Avatar from './media/Avatar';

// Avatar chip in the dashboard header: opens a small menu with
// "My profile" and "Logout".
function ProfileMenu({ name, avatarUrl, onProfile, onLogout }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/[0.08] px-2 py-2 transition hover:border-purple-400/60 hover:bg-white/[0.12] md:px-3"
      >
        <Avatar src={avatarUrl} name={name} size={32} maxInitials={1} />
        <span className="hidden max-w-[120px] truncate text-sm font-semibold sm:block">{name}</span>
        <ChevronDown size={15} className={`text-gray-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div role="menu" className="anim-pop absolute right-0 top-[calc(100%+8px)] z-50 w-52 overflow-hidden rounded-2xl border border-white/15 bg-[#170a31] p-1.5 shadow-2xl shadow-black/50">
          <div className="border-b border-white/10 px-3 pb-2.5 pt-1.5">
            <p className="truncate text-sm font-bold text-white">{name}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => { setOpen(false); onProfile(); }}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-gray-200 hover:bg-white/[0.08]"
          >
            <UserCircle size={17} className="text-purple-300" /> My profile
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => { setOpen(false); onLogout(); }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-300 hover:bg-red-500/10"
          >
            <LogOut size={17} /> Logout
          </button>
        </div>
      )}
    </div>
  );
}

export default ProfileMenu;
