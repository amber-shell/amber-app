// Small loading indicator for buttons and small elements (for blocks - Skeleton)
export default function Spinner({ size = 18, label }) {
    return (
        <span className='ui-spinner' style={{ width: size, height: size }} role={label ? 'status' : undefined}
            aria-label={label} aria-hidden={label ? undefined : 'true'} />
    );
}
