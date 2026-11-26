'use client'
// "Service by link": the executor describes a service once and gets a link for a channel or profile.
// ?from=<code> - "Create similar" (the form is filled with that service's data). Form - deal/CreateForm.jsx.
import CreateForm from '../../deal/CreateForm';

export default function CreateServicePage() {
    return <CreateForm mode='service' />;
}
