export const generateCaptcha = (req) => {
  const text = Math.random().toString(36).substring(2, 8);

  // 🔥 store in session
  req.session.captcha = text;

  console.log("🟢 CAPTCHA GENERATED:", text);
  console.log("🟡 STORED:", req.session.captcha);

  return text;
};

export const verifyCaptcha = (req, input) => {
  console.log("🟡 STORED:", req.session.captcha);
  console.log("🔵 INPUT :", input);

  return (
    req.session.captcha &&
    input &&
    req.session.captcha.toLowerCase() === input.toLowerCase()
  );
};
