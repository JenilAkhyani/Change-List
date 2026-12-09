import { Router } from 'express';
import { currentUserId, notFound } from '../http';
import { findUser, listUsers } from '../services/userService';

export const usersRouter = Router();

usersRouter.get('/users', (_req, res) => {
  res.json(listUsers());
});

usersRouter.get('/me', (req, res) => {
  const id = currentUserId(req);
  const user = id ? findUser(id) : undefined;
  if (!user) throw notFound('User not found');
  res.json(user);
});
