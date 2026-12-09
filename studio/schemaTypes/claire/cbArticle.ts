import { defineArrayMember, defineField, defineType } from 'sanity';

// Blog posts for claireboscq.com (Claire Boscq CSP).
// Separate document type from Elevated eXperience ("post") and Andy Jarvis ("ajArticle"),
// so each website only reads its own articles. Shares the Authors list and SEO object.
export const cbArticle = defineType({
  name: 'cbArticle',
  title: 'Claire Boscq blog post',
  type: 'document',
  groups: [
    { name: 'content', title: 'Content', default: true },
    { name: 'listing', title: 'Listing' },
    { name: 'seo', title: 'Search and sharing' },
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      group: 'content',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Web address',
      description: 'The article URL on claireboscq.com/this-part/. Click Generate to make it from the title.',
      type: 'slug',
      group: 'content',
      options: { source: 'title', maxLength: 140 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'mainImage',
      title: 'Main image',
      description: 'Shown on the blog card, at the top of the post and when shared on social media.',
      type: 'image',
      group: 'content',
      options: { hotspot: true },
      fields: [
        defineField({
          name: 'alt',
          title: 'Image description',
          description: 'Describe the image for accessibility and search engines.',
          type: 'string',
        }),
      ],
    }),
    defineField({
      name: 'excerpt',
      title: 'Summary',
      description: 'Short summary shown on the blog listing cards.',
      type: 'text',
      rows: 3,
      group: 'content',
      validation: (rule) => rule.max(320),
    }),
    defineField({
      name: 'author',
      title: 'Author',
      type: 'reference',
      to: [{ type: 'author' }],
      group: 'content',
    }),
    defineField({
      name: 'publishedAt',
      title: 'Published date',
      type: 'datetime',
      group: 'content',
      initialValue: () => new Date().toISOString(),
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'body',
      title: 'Article',
      type: 'array',
      group: 'content',
      of: [
        defineArrayMember({ type: 'block' }),
        defineArrayMember({
          type: 'image',
          options: { hotspot: true },
          fields: [
            defineField({ name: 'alt', title: 'Image description', type: 'string' }),
            defineField({ name: 'caption', title: 'Caption', type: 'string' }),
          ],
        }),
      ],
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'string',
      group: 'listing',
      initialValue: 'Article',
    }),
    defineField({
      name: 'tags',
      title: 'Tags',
      type: 'array',
      group: 'listing',
      of: [defineArrayMember({ type: 'string' })],
      options: { layout: 'tags' },
    }),
    defineField({
      name: 'featured',
      title: 'Feature this post',
      type: 'boolean',
      group: 'listing',
      initialValue: false,
    }),
    defineField({ name: 'seo', title: 'Search and sharing', type: 'seo', group: 'seo' }),
  ],
  orderings: [
    {
      title: 'Published, newest first',
      name: 'publishedAtDesc',
      by: [{ field: 'publishedAt', direction: 'desc' }],
    },
  ],
  preview: {
    select: { title: 'title', media: 'mainImage', date: 'publishedAt', featured: 'featured' },
    prepare: ({ title, media, date, featured }) => ({
      title,
      media,
      subtitle: [
        featured ? '★ Featured' : '',
        date
          ? new Date(date).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
          : 'Not dated',
      ]
        .filter(Boolean)
        .join(' · '),
    }),
  },
});
