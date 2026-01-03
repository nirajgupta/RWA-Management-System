const societyModel = require('../models/societyModel');

exports.showLogin = (req, res) => {
  res.render('login');
};

exports.showSignup = (req, res) => {
  societyModel.Society.find()
    .then((societies) => res.render('signup', { societies }))
    .catch((err) => {
      console.error(err);
      res.status(500).send('Server error');
    });
};

exports.showRegister = (req, res) => {
  res.render('register');
};

exports.logout = (req, res) => {
  req.logout(function () {
    res.redirect('/');
  });
};

exports.showLoginFailure = (req, res) => {
  const failureMessage = "Sorry, entered password was incorrect, Please double-check.";
  const hrefLink = '/login';
  const secondaryMessage = 'Account not created?';
  const hrefSecondaryLink = '/signup';
  const secondaryButton = 'Create Account';
  res.render('failure', {
    message: failureMessage,
    href: hrefLink,
    messageSecondary: secondaryMessage,
    hrefSecondary: hrefSecondaryLink,
    buttonSecondary: secondaryButton
  });
};
