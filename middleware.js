const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  
  // "Bearer <token>" split by space gives an array: ["Bearer", "<token>"]
  // We need index 1 to get the actual token string
  const token = authHeader && authHeader.split(' ')[1]; 

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET);
    req.user = verified;
    
    // Safety check: verify Express actually passed a valid next function
    if (typeof next === 'function') {
      next(); 
    } else {
      console.error('Express failed to pass the next() handler to the middleware.');
      return res.status(500).json({ error: 'Internal server middleware configuration error.' });
    }
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token.' });
  }
};

module.exports = authenticateToken;
