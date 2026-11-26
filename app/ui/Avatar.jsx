// Telegram avatar: a photo or a circle with the first letter of the name
export default function Avatar({ user, size = 36 }) {
    const initial = (user?.first_name || user?.username || '?').charAt(0).toUpperCase();
    const style = { width: size, height: size, borderRadius: size / 2, fontSize: Math.round(size * 0.42) };
    if (user?.photo_url) {
        return <img className='ui-avatar' src={user.photo_url} alt='' style={style} />;
    }
    return <span className='ui-avatar' style={style} aria-hidden='true'>{initial}</span>;
}
