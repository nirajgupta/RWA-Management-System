# MVC Refactor Notes

This project now follows a lightweight MVC organization to make code easier to manage:

- `models/` — Mongoose models (existing)
- `controllers/` — Controller modules with business logic
- `routes/` — Express routers that map HTTP routes to controller functions

Files added so far:

- `controllers/flatsController.js` — list, add, edit, update, delete flats; duplicate check API
- `routes/flats.js` — mounts `/flats`, `/addFlat`, `/editFlat/:id`, `/deleteFlat/:id`, `/checkFlat`
- `controllers/authController.js` — show login/signup, logout, login failure view
- `routes/auth.js` — mounts `/login`, `/signup`, `/register`, `/logout`, `/loginFailure`, and `POST /login` (uses passport)

How to add a new route (pattern):

1. Add a function to a controller: `controllers/myController.js`:

```js
exports.myAction = async (req, res) => { /* logic */ }
```

2. Add a route in `routes/myRoutes.js`:

```js
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/myController');
router.get('/myPath', ctrl.myAction);
module.exports = router;
```

3. Mount the route in `server.js`:

```js
app.use('/', require('./routes/myRoutes'));
```

Notes & next steps
- I moved the key flats and auth routes to the new structure and updated `server.js` to use them.
- I left some more complex routes in `server.js` for now; we can continue migrating them incrementally.

If you'd like, I can continue moving other route groups (profile, helpdesk, billing, CSV import) into controllers/routes next.
