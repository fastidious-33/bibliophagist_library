import type { Book } from './types';

export const PLACEHOLDER_BOOKS: Book[] = [
  {
    _id: 'B001',
    bookId: 'B001',
    title: 'The Vegetarian',
    slug: 'the-vegetarian',
    author: 'Han Kang',
    tags: ['Fiction', 'Books in translation'],
    rating: 4.5,
    publishingDate: '2007',
    publisher: 'Changbi Publishers',
    description:
      'A woman’s decision to stop eating meat spirals into a quiet, unsettling rebellion against her family and the world around her.',
    notes: 'Quiet, unsettling, impossible to put down.',
  },
  {
    _id: 'B002',
    bookId: 'B002',
    title: 'Sapiens',
    slug: 'sapiens',
    author: 'Yuval Noah Harari',
    tags: ['Non-Fiction', 'History'],
    rating: 4,
    publishingDate: '2011',
    publisher: 'Harvill Secker',
    description:
      'A sweeping account of how Homo sapiens came to dominate the planet, tracing cognitive, agricultural, and scientific revolutions.',
    notes: 'A sweeping, argument-driven tour of human history.',
  },
  {
    _id: 'B003',
    bookId: 'B003',
    title: 'Convenience Store Woman',
    slug: 'convenience-store-woman',
    author: 'Sayaka Murata',
    tags: ['Fiction', 'Books in translation'],
    rating: 4,
    publishingDate: '2016',
    publisher: 'Bungeishunju',
    description:
      'A woman who has worked at the same convenience store for eighteen years navigates a society baffled by her contentment.',
    notes: 'Short, strange, and very funny once it lands.',
  },
  {
    _id: 'B004',
    bookId: 'B004',
    title: 'The God of Small Things',
    slug: 'the-god-of-small-things',
    author: 'Arundhati Roy',
    tags: ['Fiction', 'Indian Authors'],
    rating: 5,
    publishingDate: '1997',
    publisher: 'IndiaInk',
    description:
      'Twins in Kerala grow up in the shadow of a family tragedy and the rules about who may be loved, and how much.',
    notes: 'Language that rearranges itself as you read.',
  },
];
