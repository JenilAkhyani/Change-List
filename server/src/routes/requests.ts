import { Router } from 'express';
import { parseId } from '../http';
import {
  getRequest,
  listRequests,
  parseUpdate,
  reassignRequest,
  searchRequests,
  updateRequest,
} from '../services/requestService';

export const requestsRouter = Router();

requestsRouter.get('/requests', (_req, res) => {
  res.json(listRequests());
});

requestsRouter.get('/requests/search', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  res.json(q === '' ? listRequests() : searchRequests(q));
});

requestsRouter.get('/requests/:id', (req, res) => {
  res.json(getRequest(parseId(req.params.id)));
});

requestsRouter.put('/requests/:id', (req, res) => {
  const id = parseId(req.params.id);
  res.json(updateRequest(id, parseUpdate(req.body)));
});

requestsRouter.post('/requests/:id/reassign', (req, res) => {
  res.json(reassignRequest(parseId(req.params.id), req.body));
});
