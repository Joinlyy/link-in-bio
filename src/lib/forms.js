// Public forms: question types, ready-made templates, and the CSV export.

export const FIELD_TYPES = [
  { value: 'text', label: 'Short answer' },
  { value: 'long', label: 'Long answer' },
  { value: 'select', label: 'Dropdown (pick one)' },
  { value: 'multi', label: 'Multi-select (pick several)' },
]
export const TYPE_LABEL = Object.fromEntries(FIELD_TYPES.map((t) => [t.value, t.label]))
export const MAX_FIELDS = 20

const id = () => `q${Math.random().toString(36).slice(2, 8)}`
export const newField = (type = 'text') => ({
  id: id(),
  label: '',
  type,
  required: false,
  ...(type === 'select' || type === 'multi' ? { options: ['Option 1', 'Option 2'] } : {}),
})

const q = (label, type, extra = {}) => ({ id: id(), label, type, required: false, ...extra })
const choice = (label, type, options, required = false) => q(label, type, { options, required })

/** Name and an email or phone number are always asked, so templates only list the extra questions */
export const FORM_TEMPLATES = [
  {
    key: 'contact', emoji: '💬', name: 'Contact me', desc: 'A simple way for anyone to reach you',
    form: { title: 'Contact me', description: 'Send me a message and I will reply soon.', submit_label: 'Send message', success_message: 'Thank you! I will get back to you soon.',
      fields: [choice('What is this about?', 'select', ['General question', 'Collaboration', 'Support', 'Something else']), q('Your message', 'long', { required: true })] },
  },
  {
    key: 'brand', emoji: '🤝', name: 'Brand collaboration', desc: 'Let brands send you a proper brief',
    form: { title: 'Work with me', description: 'Tell me about your brand and what you have in mind.', submit_label: 'Send enquiry', success_message: 'Thanks! I will review your brief and reply by email.',
      fields: [q('Brand name', 'text', { required: true }), q('Website or Instagram', 'text'),
        choice('Budget range', 'select', ['Under ₹10,000', '₹10,000 to ₹50,000', '₹50,000 to ₹1,00,000', 'Above ₹1,00,000']),
        choice('What do you want from me?', 'multi', ['Instagram Reel', 'Story', 'Post', 'YouTube video', 'Other']), q('What would you like to promote?', 'long', { required: true })] },
  },
  {
    key: 'call', emoji: '📞', name: 'Book a call', desc: 'Collect call requests with preferred timing',
    form: { title: 'Request a call', description: 'Pick what suits you and I will confirm the time.', submit_label: 'Request a call', success_message: 'Request received. I will confirm your time shortly.',
      fields: [choice('Preferred days', 'select', ['Weekdays', 'Weekends', 'Any day'], true), choice('Preferred time', 'select', ['Morning', 'Afternoon', 'Evening'], true), q('What would you like to talk about?', 'long')] },
  },
  {
    key: 'feedback', emoji: '⭐', name: 'Feedback', desc: 'Ask your audience what they think',
    form: { title: 'Share your feedback', description: 'It takes one minute and helps me a lot.', submit_label: 'Send feedback', success_message: 'Thank you for your feedback!',
      fields: [choice('How would you rate it?', 'select', ['Excellent', 'Good', 'Okay', 'Poor'], true), choice('What did you like?', 'multi', ['Content', 'Design', 'Price', 'Support']), q('Anything I can improve?', 'long')] },
  },
  {
    key: 'event', emoji: '🎟️', name: 'Event registration', desc: 'Sign people up for a workshop or live',
    form: { title: 'Register for the event', description: 'Reserve your spot. Details will be sent to you.', submit_label: 'Register', success_message: 'You are registered! Watch your inbox for the details.',
      fields: [choice('Which session?', 'select', ['Session 1', 'Session 2'], true), choice('How did you hear about it?', 'select', ['Instagram', 'YouTube', 'A friend', 'Other']), q('Any questions?', 'long')] },
  },
  {
    key: 'waitlist', emoji: '📬', name: 'Waitlist or newsletter', desc: 'Build a list before you launch',
    form: { title: 'Join the waitlist', description: 'Be the first to know when it goes live.', submit_label: 'Join', success_message: 'You are on the list!',
      fields: [choice('What are you interested in?', 'multi', ['Tips', 'Offers', 'New launches']), q('City', 'text')] },
  },
  {
    key: 'course', emoji: '🎓', name: 'Course interest', desc: 'See who wants your course and at what level',
    form: { title: 'Interested in the course?', description: 'Tell me a little about you.', submit_label: 'Show interest', success_message: 'Thanks! I will share the details soon.',
      fields: [choice('Your experience level', 'select', ['Beginner', 'Intermediate', 'Advanced'], true), choice('What do you want to learn?', 'multi', ['Basics', 'Growth', 'Editing', 'Monetising']), q('Your goal', 'long')] },
  },
  {
    key: 'hire', emoji: '🧑‍💻', name: 'Hire me', desc: 'Project enquiries with budget and timeline',
    form: { title: 'Start a project', description: 'Share a few details and I will send a quote.', submit_label: 'Send details', success_message: 'Thank you! I will send you a quote soon.',
      fields: [choice('Type of project', 'select', ['Video edit', 'Design', 'Content writing', 'Other'], true), choice('Budget', 'select', ['Under ₹5,000', '₹5,000 to ₹25,000', 'Above ₹25,000']), choice('Timeline', 'select', ['This week', 'This month', 'Flexible']), q('Project details', 'long', { required: true })] },
  },
  {
    key: 'survey', emoji: '📊', name: 'Audience survey', desc: 'Find out what to make next',
    form: { title: 'Quick survey', description: 'Help me make content you will love.', submit_label: 'Submit', success_message: 'Thanks for answering!',
      fields: [choice('How did you find me?', 'select', ['Instagram', 'YouTube', 'A friend', 'Search']), choice('Which topics do you want?', 'multi', ['Tutorials', 'Behind the scenes', 'Reviews', 'Q&A'], true), q('What should I make next?', 'long')] },
  },
  {
    key: 'giveaway', emoji: '🎁', name: 'Giveaway entry', desc: 'Collect entries for a giveaway',
    form: { title: 'Enter the giveaway', description: 'Fill this in to enter. Winners are announced on my page.', submit_label: 'Enter now', success_message: 'You are in! Good luck!',
      fields: [q('Instagram username', 'text', { required: true }), choice('Do you follow me?', 'select', ['Yes', 'Not yet'], true), q('Tag a friend (their username)', 'text')] },
  },
]

/** Copies a template so each form gets its own question ids */
export function fromTemplate(t) {
  return { ...t.form, fields: t.form.fields.map((f) => ({ ...f, id: id(), ...(f.options ? { options: [...f.options] } : {}) })) }
}

export const blankForm = () => ({ title: '', description: '', submit_label: 'Submit', success_message: 'Thank you! We got your response.', fields: [] })

export const formUrl = (slug) => `${window.location.origin}/f/${slug}`

const csvCell = (v) => {
  let s = Array.isArray(v) ? v.join('; ') : String(v ?? '')
  // A cell that starts with = + - @ can run as a formula when the file is opened in a spreadsheet
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replaceAll('"', '""')}"`
}

/** One CSV with the date, name, email, phone and every question */
export function responsesCsv(form, rows) {
  const head = ['Date', 'Name', 'Email', 'Phone', ...form.fields.map((f) => f.label)]
  const lines = rows.map((r) => [new Date(r.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), r.name, r.email, r.phone, ...form.fields.map((f) => r.answers?.[f.id] ?? '')])
  return `﻿${[head, ...lines].map((l) => l.map(csvCell).join(',')).join('\r\n')}`
}

export function downloadCsv(form, rows) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([responsesCsv(form, rows)], { type: 'text/csv;charset=utf-8' }))
  a.download = `${(form.title || 'form').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'form'}-responses.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
