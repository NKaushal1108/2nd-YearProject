// server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const connectDB = require('./config/db');
const userRoutes = require('./routes/user');
const adminRoutes = require('./routes/admin');
const flightRoutes = require('./routes/flight');
const feedbackRoutes = require('./routes/feedback');
const bookingRoutes = require('./routes/booking');
const adminPanelRoutes = require('./routes/adminPanel');
const paymentRoutes = require('./routes/paymentRoutes');



console.log('Environment Check:', {
    stripeKey: !!process.env.STRIPE_SECRET_KEY,
});

const app = express();

connectDB();

app.post('/api/payments/webhook', 
    express.raw({ type: 'application/json' }), 
    paymentRoutes.handleWebhook
);

app.use(express.json());
app.use(cors());

app.use('/api/users', userRoutes);
app.use('/api/admins', adminRoutes);
app.use('/api/flights', flightRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/admin', adminPanelRoutes);
app.use('/api/payments', paymentRoutes.router);


const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});