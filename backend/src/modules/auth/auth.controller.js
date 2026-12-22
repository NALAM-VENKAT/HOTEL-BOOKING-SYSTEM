const User = require('../../models/User');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const generateToken = require('../../utils/generateToken');

const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role } = req.body;
  if (!name || !email || !password) throw new ApiError(400, 'name, email and password are required');

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) throw new ApiError(409, 'An account with this email already exists');

  // self-service signup is allowed for 'customer' and 'hotel_admin' only.
  // 'platform_admin' can NEVER be set from this public endpoint - that would
  // be a privilege-escalation hole. Platform admins are provisioned via the
  // seed script or the createPlatformAdmin CLI script (see README).
  const allowedSelfServiceRoles = ['customer', 'hotel_admin'];
  const finalRole = allowedSelfServiceRoles.includes(role) ? role : 'customer';

  const user = await User.create({ name, email, password, phone, role: finalRole });

  res.status(201).json({
    success: true,
    data: { user: sanitize(user), token: generateToken(user) },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new ApiError(400, 'email and password are required');

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated');

  res.json({ success: true, data: { user: sanitize(user), token: generateToken(user) } });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: sanitize(req.user) });
});

function sanitize(user) {
  const obj = user.toObject ? user.toObject() : user;
  delete obj.password;
  return obj;
}

module.exports = { register, login, me };
