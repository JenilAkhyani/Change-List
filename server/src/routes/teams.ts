import { Router } from 'express';
import { getDb } from '../db';

export const teamsRouter = Router();

teamsRouter.get('/teams', (_req, res) => {
  const teams = getDb()
    .prepare(
      `SELECT t.id, t.name, bu.id AS business_unit_id, bu.name AS business_unit_name
       FROM teams t
       JOIN business_units bu ON bu.id = t.business_unit_id
       ORDER BY t.id`,
    )
    .all();
  res.json(teams);
});
