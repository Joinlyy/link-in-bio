// Search landing pages for the multi-platform post scheduler and public forms.
// Keep every claim true to what the product does today (see plans table and supabase/functions/social).

export const SEO_PAGES_SCHEDULER = [
  {
    slug: 'schedule-posts-instagram-linkedin-youtube',
    title: 'Schedule Instagram, LinkedIn & YouTube Posts From One Place | Joinlyy',
    description: 'Upload once, tick Instagram, LinkedIn and YouTube, pick a time and Joinlyy posts for you. Made for creators with less time. Free for your first 10 days. Made in India.',
    h1: 'Schedule posts to Instagram, LinkedIn and YouTube from one place',
    kicker: 'Post scheduler',
    intro: 'Posting on every platform, every day, eats the hours you need for creating. With Joinlyy you upload a photo, a carousel, a Reel or a video once, tick the platforms, pick a time and it posts for you, even while you sleep.',
    howto: {
      name: 'How to schedule a post to Instagram, LinkedIn and YouTube',
      steps: [
        ['Connect your accounts', 'In Automations, then Accounts, connect Instagram, LinkedIn and YouTube. You choose what Joinlyy may post to.'],
        ['Choose what to post', 'Pick a photo, a carousel, a Reel or video, or a text post for LinkedIn. Upload it and write the caption.'],
        ['Tick the platforms', 'Tick where it should go. Use one caption for all, or write a different caption and time for each platform.'],
        ['Pick the time or post now', 'Choose a date and time in India time, up to 75 days ahead, or press Post now.'],
      ],
    },
    sections: [
      { h2: 'The problem most creators have: no time', body: [
        'Most creators are not short of ideas. They are short of hours. Filming, editing and then posting the same piece again on three apps takes a whole evening every week.',
        'A scheduler fixes the last and most boring part. You make your content when you have energy, and Joinlyy publishes it at the time you choose, on every platform you picked.',
        { list: ['Batch a week of posts in one sitting', 'Post at 7 pm even when you are travelling or asleep', 'Upload once, publish on three platforms', 'See every post, its time and its status in one list'] },
      ] },
      { h2: 'What each platform gets', body: [
        { list: ['Instagram: single photos, carousels of up to 10 photos and Reels (needs a Business or Creator account)', 'LinkedIn: text posts, photos, multi-photo posts of up to 9 photos and videos on your profile', 'YouTube: videos and Shorts, with a title, a description and public, unlisted or private visibility', 'Facebook Pages: coming soon'] },
        'Videos are MP4 or MOV files up to 50 MB each.',
      ] },
      { h2: 'Same caption, or a different one for each platform', body: [
        'A LinkedIn post and an Instagram caption should not always read the same. Keep one caption when you are in a hurry, or switch on different captions and times for each platform with one tap.',
      ] },
      { h2: 'Limits by plan', body: [
        { list: ['Starter, free: a 10 day trial with up to 30 posts, 20 of them videos, 3 posts a day', 'Creator, Rs 199 a month: 60 posts and 45 videos a month, 6 posts a day', 'Pro, Rs 399 a month: 90 posts and 60 videos a month, 10 posts a day'] },
        'Each post to one platform counts once, a month is counted in India time, and cancelled or failed posts do not count. Up to 300 MB of files can wait to go out at one time.',
      ] },
      { h2: 'Safe and tidy', body: [
        'Joinlyy uses each platform’s official publishing API, so your passwords are never shared. It only posts what you uploaded, to the accounts you connected, at the time you chose. Your uploaded files are deleted from our storage once the post is published.',
      ] },
    ],
    faq: [
      ['Is the scheduler free?', 'It is free for your first 10 days, with up to 30 posts and 20 videos. After that it is part of the Creator and Pro plans.'],
      ['Which platforms can I post to?', 'Instagram, LinkedIn and YouTube today. Facebook Pages are coming soon.'],
      ['Can I post to several platforms at once?', 'Yes. Tick as many as you like. You can use one caption for all or a different caption and time for each.'],
      ['How far ahead can I schedule?', 'Up to 75 days ahead, and you can also press Post now.'],
      ['What happens to my files after posting?', 'They are deleted from our storage once the post is published. We keep only the post link, time and status.'],
    ],
    related: ['instagram-post-scheduler', 'schedule-linkedin-posts', 'schedule-youtube-videos-and-shorts', 'batch-content-save-time-creators'],
  },
  {
    slug: 'schedule-linkedin-posts',
    title: 'Schedule LinkedIn Posts: Text, Photos, Carousels & Video | Joinlyy',
    description: 'Schedule LinkedIn posts from the same place as Instagram and YouTube. Text, photos, multi-photo posts and videos. Free for your first 10 days. Made in India.',
    h1: 'Schedule LinkedIn posts without opening LinkedIn',
    kicker: 'LinkedIn',
    intro: 'Consistent posting builds a professional audience, but opening LinkedIn at the right time every day is hard when you are busy. Joinlyy lets you write your posts ahead of time and publishes them for you.',
    sections: [
      { h2: 'What you can schedule on LinkedIn', body: [
        { list: ['Text posts with up to 3,000 characters', 'A single photo', 'A multi-photo post of up to 9 photos', 'A video (MP4 or MOV up to 50 MB)'] },
        'Posts go to your own LinkedIn profile. Company Pages are not supported yet.',
      ] },
      { h2: 'Reuse one idea across platforms', body: [
        'Turn one Reel into a LinkedIn video and a YouTube Short in the same scheduling screen. Tick all three, write a caption for each if you want, and pick one time or a different time for every platform.',
      ] },
      { h2: 'How to connect LinkedIn', body: [
        'Open Automations, then Accounts, and press Connect on LinkedIn. LinkedIn asks you to allow Joinlyy to post for you. You can disconnect any time, and LinkedIn asks you to reconnect about every 60 days.',
      ] },
      { h2: 'Limits', body: [
        'LinkedIn posts count towards the same monthly plan limit as your other platforms: 30 posts during the 10 day free trial, then 60 a month on Creator and 90 on Pro.',
      ] },
    ],
    faq: [
      ['Can I schedule LinkedIn text posts?', 'Yes. Text posts, photos, multi-photo posts and videos are supported.'],
      ['Can I post to a LinkedIn Company Page?', 'Not yet. Posts go to your personal profile for now.'],
      ['Is it free?', 'The scheduler is free for your first 10 days. After that it is part of the Creator and Pro plans.'],
    ],
    related: ['schedule-posts-instagram-linkedin-youtube', 'schedule-youtube-videos-and-shorts', 'batch-content-save-time-creators'],
  },
  {
    slug: 'schedule-youtube-videos-and-shorts',
    title: 'Schedule YouTube Videos & Shorts: Upload Once, Publish Later | Joinlyy',
    description: 'Schedule YouTube videos and Shorts with a title, description and public, unlisted or private visibility. Works with Instagram and LinkedIn in one place. Free for 10 days.',
    h1: 'Schedule YouTube videos and Shorts',
    kicker: 'YouTube',
    intro: 'Upload your video when it is ready and let it go live at the time that suits your audience. Joinlyy publishes it to your YouTube channel for you.',
    sections: [
      { h2: 'What you can set', body: [
        { list: ['A title of up to 100 characters', 'A description of up to 5,000 characters', 'Shorts, for vertical videos', 'Visibility: public, unlisted or private', 'The exact time, in India time, or Post now'] },
        'Videos are MP4 or MOV files up to 50 MB. For longer or larger videos, upload them in YouTube Studio.',
      ] },
      { h2: 'One video, three platforms', body: [
        'A short vertical clip can go to a Reel, a YouTube Short and a LinkedIn video from the same screen. Tick the platforms and you are done.',
      ] },
      { h2: 'Connecting your channel', body: [
        'Open Automations, then Accounts, and press Connect on YouTube. Sign in with Google and allow Joinlyy to upload videos for you. You can disconnect any time.',
      ] },
    ],
    faq: [
      ['Can I schedule YouTube Shorts?', 'Yes. Switch on Shorts for a vertical video.'],
      ['Can I upload a private or unlisted video?', 'Yes. Choose public, unlisted or private for each video.'],
      ['How big can the video be?', 'Up to 50 MB. For larger videos use YouTube Studio.'],
    ],
    related: ['schedule-posts-instagram-linkedin-youtube', 'schedule-linkedin-posts', 'schedule-instagram-reels-free'],
  },
  {
    slug: 'batch-content-save-time-creators',
    title: 'How Busy Creators Post Every Day With Less Time (Batch & Schedule) | Joinlyy',
    description: 'A simple weekly routine for creators with a job or little time: batch your content in one sitting, schedule it for the week and stay consistent on Instagram, LinkedIn and YouTube.',
    h1: 'How to post every day when you have no time',
    kicker: 'Guide',
    intro: 'Consistency beats talent on social media, but most creators also have a job, classes or a family. The fix is not to work harder. It is to separate making content from posting it.',
    sections: [
      { h2: 'Step 1: pick one day to make content', body: [
        'Choose one session a week, for example Sunday afternoon. Film, edit and write captions for the whole week in one go. Your brain stays in one mode, and you stop starting from zero every day.',
      ] },
      { h2: 'Step 2: schedule everything in one sitting', body: [
        { list: ['Upload each piece and write its caption', 'Tick the platforms it should go to', 'Pick the day and time for each post', 'Check the list once to make sure the week looks balanced'] },
        'With Joinlyy this takes about an hour for a week of posts across Instagram, LinkedIn and YouTube.',
      ] },
      { h2: 'Step 3: use a simple weekly mix', body: [
        { list: ['2 short videos (Reels and Shorts)', '2 carousels or photo posts', '1 text post for LinkedIn', '1 longer video or a story you tell in parts'] },
        'Repeat a good idea in another format instead of inventing new ones every time.',
      ] },
      { h2: 'Step 4: post at your audience’s time, not yours', body: [
        'Look at your analytics for the hours your followers are online and pick those times. A scheduler lets you post at 8 pm even if you are in a meeting.',
      ] },
      { h2: 'Step 5: keep the replies automatic', body: [
        'Pair each post with a comment to DM keyword so everyone who comments gets your link without you typing. Your time goes to creating, not replying.',
      ] },
    ],
    faq: [
      ['How long does it take to schedule a week of content?', 'About an hour once the content is ready: upload, caption, tick the platforms and choose the time.'],
      ['Do scheduled posts look different?', 'No. They are published through each platform’s official tools, like any other post.'],
      ['Which tool should I use?', 'Joinlyy schedules Instagram, LinkedIn and YouTube posts, and the first 10 days are free.'],
    ],
    related: ['schedule-posts-instagram-linkedin-youtube', 'instagram-post-scheduler', 'how-to-set-up-comment-to-dm'],
  },
  {
    slug: 'free-online-form-builder-india',
    title: 'Free Online Form Builder for Creators: Share a Link, Get Responses | Joinlyy',
    description: 'Build a form in minutes, share the link anywhere and read every response in a table you can download as CSV. Ready-made templates for collabs, bookings and giveaways. Free to start.',
    h1: 'A free form builder with a shareable link',
    kicker: 'Forms',
    intro: 'Collab requests, booking requests, giveaways, feedback: creators need forms all the time. Joinlyy lets you build one in minutes, share the link in your bio or WhatsApp and read the answers in a table.',
    howto: {
      name: 'How to create a form and share it',
      steps: [
        ['Open Forms', 'In your dashboard open Brands & Audience, then Audience, then Forms.'],
        ['Pick a template', 'Choose one of 10 templates or start from a blank form.'],
        ['Edit the questions', 'Add short answers, long answers, dropdowns or multi-select questions, and mark what is required.'],
        ['Share the link', 'Copy the link and paste it in your bio, Stories or WhatsApp. Responses appear in a table you can download as CSV.'],
      ],
    },
    sections: [
      { h2: 'Simple on purpose', body: [
        { list: ['Name and an email or a phone number are always collected, so you can always follow up', 'Add up to 20 questions of your own', 'Short answer, long answer, dropdown (pick one) and multi-select (pick several)', 'Mark any question as required'] },
      ] },
      { h2: 'See every answer', body: [
        'Responses appear in a table with the date, name, contact details and every answer. Open a row to read the full response, and download everything as a CSV file for Excel or Google Sheets.',
      ] },
      { h2: 'Built to be safe', body: [
        'The form checks every answer on our server, hides a trap field that only bots fill in and limits repeat submissions. Only you can read your responses, and the form link is hidden from search engines.',
      ] },
      { h2: 'Limits by plan', body: [
        { list: ['Starter, free: 5 new forms a month', 'Creator and Pro: no limit on creating forms', 'Every plan: up to 5 forms active at a time, and up to 5,000 responses on each form'] },
      ] },
    ],
    faq: [
      ['Is the form builder free?', 'Yes. Starter creates up to 5 new forms a month. Creator and Pro have no limit on creating forms.'],
      ['Can I download the responses?', 'Yes, as a CSV file that opens in Excel and Google Sheets.'],
      ['Do I need to add name and email fields?', 'No. Name and an email or phone number are always asked.'],
      ['Can I use a form on my link in bio?', 'Yes. Paste the form link into a button on your page, or pick one of your forms when you add a button.'],
    ],
    related: ['form-templates-for-creators', 'link-in-bio-for-indian-creators', 'creator-media-kit-generator'],
  },
  {
    slug: 'form-templates-for-creators',
    title: '10 Form Templates for Creators: Collabs, Bookings, Giveaways & More | Joinlyy',
    description: 'Ten ready-made form templates for creators: brand collaboration, booking a call, giveaway, feedback, event registration, waitlist and more. Edit and share in minutes.',
    h1: '10 form templates every creator can use',
    kicker: 'Forms',
    intro: 'Starting from a blank form is slow. These ten templates cover what creators ask their audience most often. Open one in Joinlyy, change the questions and share the link.',
    sections: [
      { h2: 'The templates', body: [
        { list: ['Contact me: topic and message', 'Brand collaboration: brand, budget, deliverables and brief', 'Book a call: preferred days and times', 'Feedback: rating, what they liked and ideas', 'Event registration: session and questions', 'Waitlist or newsletter: interests and city', 'Course interest: level and goals', 'Hire me: project type, budget and timeline', 'Audience survey: topics they want next', 'Giveaway entry: Instagram username and a tagged friend'] },
      ] },
      { h2: 'Tips for forms that get answered', body: [
        { list: ['Keep it under six questions', 'Mark only what you really need as required', 'Use dropdowns instead of typing where you can', 'Tell people what happens after they send it'] },
      ] },
    ],
    faq: [
      ['Can I change a template?', 'Yes. Every question can be edited, removed or reordered, and you can add your own.'],
      ['Where do the responses go?', 'To a table in your dashboard that you can download as CSV.'],
    ],
    related: ['free-online-form-builder-india', 'link-in-bio-for-indian-creators'],
  },
]
