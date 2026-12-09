import { Router } from 'express';
import { currentUserId, parseId } from '../http';
import { addAttachment, listAttachments } from '../services/attachmentService';

export const attachmentsRouter = Router();

attachmentsRouter.get('/requests/:id/attachments', (req, res) => {
  res.json(listAttachments(parseId(req.params.id)));
});

attachmentsRouter.post('/requests/:id/attachments', (req, res) => {
  const attachment = addAttachment(parseId(req.params.id), currentUserId(req), req.body);
  res.status(201).json(attachment);
});
