import { useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react';

// Your API has no photo upload yet, so photos are saved in this browser, one per email.
const EVENT = 'zana-avatar';
const keyFor = (email: string) => `zana-avatar:${email.toLowerCase()}`;

const subscribe = (onChange: () => void) => {
    window.addEventListener(EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
        window.removeEventListener(EVENT, onChange);
        window.removeEventListener('storage', onChange);
    };
};

/** Re-renders every place that shows the photo as soon as it changes. */
export function useAvatar(email?: string) {
    return useSyncExternalStore(subscribe, () => {
        if (!email) return null;
        try { return localStorage.getItem(keyFor(email)); } catch { return null; }
    });
}

function saveAvatar(email: string, image: string | null) {
    try {
        if (image) localStorage.setItem(keyFor(email), image);
        else localStorage.removeItem(keyFor(email));
        window.dispatchEvent(new Event(EVENT));
        return true;
    } catch { return false; }
}

// Crop to a square and shrink, so large phone photos fit in browser storage.
async function resize(file: File) {
    const img = await createImageBitmap(file);
    const side = Math.min(img.width, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL('image/jpeg', 0.85);
}

export function UserAvatar({ email, name, className = '' }: { email?: string; name: string; className?: string }) {
    const image = useAvatar(email);
    const letters = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    return (
        <span className={`grid shrink-0 place-items-center overflow-hidden font-semibold ${className}`}>
            {image ? <img src={image} alt={name} className="h-full w-full object-cover" /> : letters}
        </span>
    );
}

export function AvatarPicker({ email, name }: { email: string; name: string }) {
    const image = useAvatar(email);
    const input = useRef<HTMLInputElement>(null);
    const [error, setError] = useState('');
    const button = 'h-10 rounded-xl border border-[var(--z-line2)] px-4 text-sm font-medium hover:bg-[var(--z-surface)]';

    const pick = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = ''; // lets the same file be picked again
        if (!file) return;
        setError('');
        if (!file.type.startsWith('image/')) return setError('Choose an image file.');
        try {
            if (!saveAvatar(email, await resize(file))) setError('This browser couldn’t save the photo.');
        } catch {
            setError('That image couldn’t be read. Try a JPG or PNG.');
        }
    };

    return (
        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[var(--z-soft)] p-5">
            <UserAvatar email={email} name={name} className="h-16 w-16 rounded-full border border-[var(--z-line2)] text-sm" />
            <div className="min-w-0 flex-1">
                <div className="font-semibold">{name}</div>
                {error && <p role="alert" className="mt-1 text-xs text-red-500">{error}</p>}
            </div>
            <input ref={input} type="file" accept="image/*" onChange={pick} className="hidden" />
            <button type="button" onClick={() => input.current?.click()} className={button}>
                {image ? 'Change photo' : 'Upload photo'}
            </button>
            {image && <button type="button" onClick={() => saveAvatar(email, null)} className={button}>Remove</button>}
        </div>
    );
}