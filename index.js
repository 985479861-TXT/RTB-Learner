const express = require("express");
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
// require('dotenv').config();

const { Quiz, Result, User } = require('./model');
const authenticateToken = require('./middleware');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/RTB';
mongoose.connect(MONGODB_URI)
    .then(() => console.log('Successfully connected to MongoDB Cluster.'))
    .catch((err) => console.error('MongoDB connection error:', err));


app.get('/api/quizzes', async (req, res) => {
    try {
        const quizzes = await Quiz.find({}, 'title description');
        res.json(quizzes);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Fetch a specific quiz 
app.get('/api/quizzes/:id', async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);
        if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

        // Remove correctOptionIndex from the response 
        const safeQuestions = quiz.questions.map(q => ({
            _id: q._id,
            text: q.text,
            options: q.options
        }));

        res.json({ _id: quiz._id, title: quiz.title, questions: safeQuestions });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/quizzes/:id/submit', authenticateToken, async (req, res) => {
    try {
        const { userAnswers } = req.body;
        const userId = req.user.id; // Automatically grabbed securely from the validated JWT token

        const quiz = await Quiz.findById(req.params.id);
        if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

        let score = 0;
        const feedback = [];

        quiz.questions.forEach((question) => {
            const submittedAnswer = userAnswers[question._id];
            const isCorrect = submittedAnswer === question.correctOptionIndex;
            if (isCorrect) score++;

            feedback.push({
                questionId: question._id,
                correctOptionIndex: question.correctOptionIndex,
                wasCorrect: isCorrect
            });
        });

        const result = new Result({
            userId, // Secure ID
            quizId: quiz._id,
            score,
            totalQuestions: quiz.questions.length
        });
        await result.save();

        res.json({ score, totalQuestions: quiz.questions.length, feedback });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, password } = req.body;
        const existingUser = await User.findOne({ username });
        if (existingUser) return res.status(400).json({ error: 'Username already exists' });

        const newUser = new User({ username, password });
        await newUser.save();

        res.status(201).json({ message: 'User registered successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. USER LOGIN (Generates Token)
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username });
        if (!user) return res.status(400).json({ error: 'Invalid username or password' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ error: 'Invalid username or password' });

        // Generate JWT Token
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
        res.json({ token, username: user.username });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/quizzes', async (req, res) => {
    try {
        const { title, description, studyMaterial, questions } = req.body;

        // Basic request validation
        if (!title || !studyMaterial || !questions || !Array.isArray(questions)) {
            return res.status(400).json({ error: 'Missing required quiz fields or invalid questions format.' });
        }

        // Create the new quiz document matching our Mongoose schema
        const newQuiz = new Quiz({
            title,
            description,
            studyMaterial,
            questions // Contains array of { text, options, correctOptionIndex }
        });

        // Save configuration directly to the database
        const savedQuiz = await newQuiz.save();

        res.status(201).json({
            message: 'Quiz created successfully!',
            quizId: savedQuiz._id
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, () => {
    console.log("http://localhost:8080")
});