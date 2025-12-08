const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Booking = require('../models/Booking');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Helper function to generate booking number
const generateBookingNumber = () => {
    const prefix = 'BK';
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${prefix}${timestamp}${random}`;
};

// Create checkout session route
router.post('/create-checkout-session', auth, async (req, res) => {
    try {
        const { amount, flightDetails, successUrl, cancelUrl } = req.body;

        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [
                {
                    price_data: {
                        currency: 'usd',
                        product_data: {
                            name: `Flight: ${flightDetails.from} to ${flightDetails.to}`,
                            description: `${flightDetails.classType} - Seat ${flightDetails.seatNumber}`,
                        },
                        unit_amount: Math.round(amount * 100),
                    },
                    quantity: 1,
                },
            ],
            mode: 'payment',
            success_url: successUrl,
            cancel_url: cancelUrl,
            metadata: {
                flightId: flightDetails.flightId,
                userId: req.user.id,
                seatNumber: flightDetails.seatNumber,
                classType: flightDetails.classType,
                amount: amount.toString()
            }
        });

        res.json({ sessionId: session.id });
    } catch (error) {
        console.error('Payment error:', error);
        res.status(500).json({ 
            message: 'Error creating checkout session',
            error: error.message 
        });
    }
});

// Webhook handler
const handleWebhook = async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
        event = stripe.webhooks.constructEvent(
            req.body,
            sig,
            process.env.STRIPE_WEBHOOK_SECRET
        );
    } catch (err) {
        console.error('Webhook Error:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle successful payment
    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        
        try {
            // Create booking in database
            const booking = new Booking({
                bookingNumber: generateBookingNumber(),
                user: session.metadata.userId,
                flight: session.metadata.flightId,
                seatNumber: session.metadata.seatNumber,
                classType: session.metadata.classType,
                totalPrice: parseFloat(session.metadata.amount),
                paymentId: session.payment_intent,
                bookingDate: new Date()
            });

            await booking.save();
            console.log('Booking created successfully:', booking);
        } catch (error) {
            console.error('Error creating booking:', error);
            return res.status(500).json({ error: 'Error creating booking' });
        }
    }

    res.json({ received: true });
};

module.exports = {
    router,
    handleWebhook
};