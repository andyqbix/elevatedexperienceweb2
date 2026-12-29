// OUR BOOKS
// Descriptions are condensed from the published blurbs (Leanpub, Amazon and Claire's launch article).
// Covers live in src/assets/books, named after each book's key.
import { links } from '@/data/site';
import { typeset } from '@/lib/text';

export const books = typeset({
  meta: {
    title: 'Our Books by Claire Boscq CSP and Andy Jarvis',
    description: 'Six books by the Power Duo on leadership, Customer eXperience, workplace culture and digital transformation, including When Work Works and Digital King.',
  },
  hero: {
    eyebrow: 'OUR BOOKS',
    heading: 'The Thinking Behind the Power Duo.',
    line: 'Six books. Two authors. One belief: business works better when people do.',
    text: 'From the beehive to the boardroom, these are the stories, tools and frameworks Claire Boscq CSP and Andy Jarvis have gathered over decades of real work with real organisations.',
  },
  buy: 'BUY ON AMAZON',
  insideLabel: 'Inside the book',
  // Strip on the Power Duo page
  strip: { eyebrow: 'SIX BOOKS', heading: 'We Wrote the Books on It.', text: 'Five by Claire, one by Andy. Pick one from the shelf to find out more.', cta: { label: 'EXPLORE OUR BOOKS', href: links.books } },
  // Feature on the Resources page
  feature: { eyebrow: 'OUR BOOKS', heading: 'Take Our Thinking Home With You.', text: 'Start with the two newest: *When Work Works* by Claire Boscq CSP and *Digital King* by Andy Jarvis. Then discover four more books on service, care and the energy of great workplaces.', cta: { label: 'EXPLORE ALL SIX BOOKS', href: links.books } },
  latest: { eyebrow: 'NEW IN 2026', heading: 'One for the Heart of Your Business. One for Its Systems.' },
  featured: [
    {
      key: 'when-work-works',
      title: 'When Work Works',
      subtitle: 'Repairing the heart of business so people and performance shine from within',
      author: 'Claire Boscq CSP',
      published: 'March 2026',
      href: 'https://www.amazon.co.uk/dp/B0GQ82ZBX4',
      body: [
        'People are busy, calendars are full and targets are chased. Yet energy is low and work feels heavier than it should.',
        'Claire looks beneath the surface of working life and shows why performance rarely struggles because people are failing. It struggles because the experience of work has drifted. This is a practical guide to redesigning it, for people and for business.',
      ],
      inside: ['The Heart-Led Business Growth Blueprint™', 'How inner, shared and business eXperience connect', 'Practical tools for culture, energy and environment'],
    },
    {
      key: 'digital-king',
      title: 'Digital King',
      subtitle: 'Unscrambling complexity to build an EPIC future',
      author: 'Andy Jarvis',
      published: 'February 2026',
      href: 'https://www.amazon.co.uk/dp/B0GLHMN3NJ',
      body: [
        'Too many digital transformation projects start with a purchase order instead of a purpose. The result is systems that are too complex and a culture that is too tired.',
        'Drawing on three decades in global technology, Andy shows leaders how to cut through the noise, take back control and bring high-tech precision together with genuine human connection. It is a manifesto for leadership, not a textbook on coding.',
      ],
      inside: ["The King's Law of Radical Simplicity", 'The DiX Matrix: is your business Broken, Fragmented, Automated or EPIC?', 'A five-step roadmap from chaos to clarity'],
    },
  ],
  more: { eyebrow: 'MORE FROM CLAIRE', heading: 'Bees, Butterflies, Feng Shui and a Secret Shopper.', text: 'Four more books on service, care and the energy that makes people want to come back.' },
  shelf: [
    {
      key: 'bizshui',
      title: 'BizShui™',
      subtitle: '9 Keys to Feng Shui your Business for Success',
      author: 'Claire Boscq CSP',
      published: 'January 2022',
      badge: 'Amazon bestseller in Business Feng Shui',
      href: 'https://www.amazon.co.uk/dp/B09QFNGJQY',
      text: 'Your surroundings shape how you think, feel and behave. Claire blends traditional Feng Shui with modern business to help you create workplaces that support people, delight customers and let growth flow.',
    },
    {
      key: 'secret-diary',
      title: 'The Secret Diary of a Mystery Shopper',
      subtitle: 'The Good, The Bad and The Exceptional',
      author: 'Claire Boscq CSP',
      published: 'August 2020',
      badge: 'No. 1 Amazon bestseller in customer service',
      href: 'https://www.amazon.co.uk/dp/B08GKWLJGC',
      text: 'True customer service stories from someone paid to shop, dine and sleep in fabulous hotels. Discover what your customers really see, and how mystery shopping can lift your service.',
    },
    {
      key: 'thriving-by-caring',
      title: 'Thriving by Caring',
      subtitle: '10 business leadership principles for growth through a caring service culture',
      author: 'Claire Boscq CSP',
      published: 'September 2018',
      href: 'https://www.amazon.co.uk/dp/0244404623',
      text: 'Ten principles for leaders who want to grow by bringing more care to everything they do: listening better, supporting their people and guiding customers at an emotional level.',
    },
    {
      key: 'thrive-with-the-hive',
      title: 'Thrive with The Hive',
      subtitle: "A practical guide to service excellence with lessons from nature's most powerful business organisation",
      author: 'Claire Boscq CSP',
      published: 'January 2016',
      href: 'https://www.amazon.co.uk/dp/1326492837',
      text: 'A beehive is a brilliantly run business. Follow the Customer Service Waggle Dance, ten steps that turn the wisdom of the bees into a service culture your customers will remember.',
    },
  ],
  cta: {
    eyebrow: 'FROM THE PAGE TO THE STAGE',
    heading: 'Loved the Books? Meet the Authors.',
    body: ['Bring the ideas to life for your audience or your leadership team, with Claire and Andy together on stage or in the room.'],
    buttons: [{ label: 'EXPLORE OUR KEYNOTE', href: links.keynote }, { label: 'TALK TO US', href: links.contact }],
  },
});
