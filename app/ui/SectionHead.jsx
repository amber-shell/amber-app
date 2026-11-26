// Card section header: an icon in a colored tile + title + an optional "?".
import HelpTip from './HelpTip';

export default function SectionHead({ icon: Icon, tone = 'amber', title, help, helpTitle, aside }) {
    return (
        <div className='section-head'>
            {Icon && (
                <span className='ui-icon-tile section-head__icon' data-tone={tone}>
                    <Icon size={18} aria-hidden='true' />
                </span>
            )}
            <span className='section-head__title'>{title}</span>
            {help && <HelpTip title={helpTitle || title}><p>{help}</p></HelpTip>}
            {aside}
        </div>
    );
}
