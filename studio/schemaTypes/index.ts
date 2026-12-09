import { post } from './post';
import { author } from './author';
import { seo } from './seo';
import { ajArticle } from './andy/ajArticle';
import { ajTikTok } from './andy/ajTikTok';
import { cbArticle } from './claire/cbArticle';

export const schemaTypes = [post, author, seo, ajArticle, ajTikTok, cbArticle];
