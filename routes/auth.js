const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const passport = require('passport');

router.get('/login', authController.showLogin);
router.post('/login', passport.authenticate('local', { successRedirect: '/home', failureRedirect: '/loginFailure' }));

router.get('/signup', authController.showSignup);
router.get('/register', authController.showRegister);
router.get('/logout', authController.logout);
router.get('/loginFailure', authController.showLoginFailure);

module.exports = router;
