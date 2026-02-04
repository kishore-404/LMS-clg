import jwt from "jsonwebtoken";

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    {
      expiresIn: "60m" // ⏱️ 10 minutes auto logout
    }
  );
};

export default generateToken;
