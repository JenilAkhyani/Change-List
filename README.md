# Change List

An internal tool for marketing teams to create, track and review change requests.

## Prerequisites

- Node.js 22 or later
- npm

## Install

```bash
npm install
npm install --prefix server
```

## Create the database

```bash
npm run seed
```

This creates `server/data/app.db` with sample teams, users and requests. Run it again at any time to reset the data.

## Run

```bash
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3001

## Switching users

The first page lists every user with their teams and roles. Pick one to sign in as that user. Use **Switch user** in the header to go back to the list and pick someone else.
