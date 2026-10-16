import { sqliteTable, text, integer, primaryKey } from 'drizzle-orm/sqlite-core';
export const profiles=sqliteTable('profiles',{id:text('id').primaryKey(),name:text('name').notNull().unique(),bio:text('bio').notNull().default(''),created:integer('created').notNull()});
export const communities=sqliteTable('communities',{id:text('id').primaryKey(),name:text('name').notNull().unique(),description:text('description').notNull(),owner:text('owner'),created:integer('created').notNull()});
export const posts=sqliteTable('posts',{id:text('id').primaryKey(),community:text('community').notNull(),author:text('author').notNull(),title:text('title').notNull(),body:text('body').notNull(),image:text('image'),created:integer('created').notNull()});
export const comments=sqliteTable('comments',{id:text('id').primaryKey(),post:text('post').notNull(),author:text('author').notNull(),body:text('body').notNull(),created:integer('created').notNull()});
export const votes=sqliteTable('votes',{post:text('post').notNull(),user:text('user').notNull(),value:integer('value').notNull()},t=>[primaryKey({columns:[t.post,t.user]})]);
export const members=sqliteTable('members',{community:text('community').notNull(),user:text('user').notNull()},t=>[primaryKey({columns:[t.community,t.user]})]);
