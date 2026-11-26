// Card. variant: default | hero (the screen's main card: amber light "from under the edge", only one per screen)
// | raised (raised, no border) | compact (smaller padding).
export default function Card({ variant = 'default', as: Tag = 'section', className = '', children, ...rest }) {
    const classes = ['ui-card', variant !== 'default' && `ui-card--${variant}`, className].filter(Boolean).join(' ');
    return <Tag className={classes} {...rest}>{children}</Tag>;
}
