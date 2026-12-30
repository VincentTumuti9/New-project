import pool from '../config/db.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';


export const registerUser = async (req, res) => {
    try {
        const { fullname, email, password, role } = req.body;

        
        if (!fullname || !email || !password || !role) {
            return res.status(400).json({
                message: 'All fields are required'
            });
        }

       e
        if (!['organiser', 'attendee'].includes(role)) {
            return res.status(400).json({
                message: 'Invalid user role'
            });
        }

        
        const existingUser = await pool.query(
            'SELECT userid FROM users WHERE email = $1',
            [email]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        
        const hashedPassword = await bcrypt.hash(password, 12);

        
        const result = await pool.query(
            `INSERT INTO users
            (fullname, email, password, role)
            VALUES ($1, $2, $3, $4)
            RETURNING userid, fullname, email, role`,
            [fullname, email, hashedPassword, role]
        );

        res.status(201).json({
            message: 'Registration successful',
            user: result.rows[0]
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Registration failed'
        });
    }
};


export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        
        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const user = result.rows[0];

        
        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        
        const token = jwt.sign(
            {
                userid: user.userid,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        return res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                userid: user.userid,
                fullname: user.fullname,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Login failed'
        });
    }
};