// Empty state: icon, title, explanation and (optionally) an action.
export default function EmptyState({ icon: Icon, title, children, action }) {
    return (
        <div className='ui-empty'>
            {Icon && <div className='ui-empty__icon'><Icon size={24} aria-hidden='true' /></div>}
            {title && <div className='ui-empty__title'>{title}</div>}
            {children && <div style={{ fontSize: 14, lineHeight: '20px', maxWidth: 300 }}>{children}</div>}
            {action && <div style={{ marginTop: 8 }}>{action}</div>}
        </div>
    );
}
