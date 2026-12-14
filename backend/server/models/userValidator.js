const z = require('zod')

//validates when new user creates an account
const userValidation = data => { 
  const registerValidationSchema = z.object({
    username : z.string().min(6, 'Username must be 6 characters or more'),
    email: z.string().email('Please Input a valid email'),
    password: z.string().min(8, 'Password must be 8 or more characters').trim(),
  });
  
  return registerValidationSchema.safeParse(data)
};

//validate user request when logging in
const userLoginValidation = data => {
  const loginValidationSchema = z.object({
    username : z.string().min(6, 'Username must be 6 characters or more'),
    password: z.string().min(8, 'Password must be 8 or more characters').trim(),
  });
  return loginValidationSchema.safeParse(data)
};

//validate a username change from the profile page
const usernameValidation = data => z.object({
  username: z.string().trim().min(6, 'Username must be 6 characters or more'),
}).safeParse(data);

//validate a request for a forgotten username or password
const forgotValidation = data => z.object({
  email: z.string().trim().email('Please Input a valid email'),
}).safeParse(data);

//validate a new password sent with a reset token
const resetPasswordValidation = data => z.object({
  token: z.string().min(1, 'This reset link is invalid or has expired. Request a new one.'),
  password: z.string().min(8, 'Password must be 8 or more characters').trim(),
}).safeParse(data);

//validate a skill level, where an empty one clears it
const skillLevelValidation = data => z.object({
  skillLevel: z.enum(['', 'beginner', 'intermediate', 'advanced', 'expert'], { errorMap: () => ({ message: 'Pick a skill level from the list.' }) }),
}).safeParse(data);

module.exports.userValidation = userValidation;
module.exports.userLoginValidation = userLoginValidation;
module.exports.usernameValidation = usernameValidation;
module.exports.skillLevelValidation = skillLevelValidation;
module.exports.forgotValidation = forgotValidation;
module.exports.resetPasswordValidation = resetPasswordValidation;