// Escape user input so it is matched literally inside a RegExp.
module.exports = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
