// Delivered work (from the log): the "what was done" text, the customer's form fields and extra links
import SafeValue from '../ui/SafeValue';
import { t } from '../i18n';

export default function WorkView({ work, compact = false }) {
    if (!work) return null;
    return (
        <div className={`work-view${compact ? ' work-view--compact' : ''}`}>
            {work.text && <p className='work-view__text pre-wrap'>{work.text}</p>}
            {[...(work.fields || []), ...(work.extra_links || []).map((x) => ({ label: x.label || t('deal.extraLink'), value: x.value }))]
                .map((f, i) => (
                    <div key={i} className='work-view__field'>
                        <span className='work-view__label'>{f.label}</span>
                        <SafeValue value={f.value} />
                    </div>
                ))}
        </div>
    );
}
