import { Router } from 'express';
import { currentUserId, parseId } from '../http';
import { addComment, listComments } from '../services/commentService';

export const commentsRouter = Router();

commentsRouter.get('/requests/:id/comments', (req, res) => {
  res.json(listComments(parseId(req.params.id)));
});

commentsRouter.post('/requests/:id/comments', (req, res) => {
  const comment = addComment(parseId(req.params.id), currentUserId(req), req.body);
  res.status(201).json(comment);
});
