import nodemailer from 'nodemailer';

//It is an object that handles sending emails.
let transporter;

//Create and return a nodemailer transporter
const getTransporter = () => {
    if (!transporter) {    
         const port = Number(process.env.SMTP_PORT) || 587;
         transporter = nodemailer.createTransport({
            pool: true,
            maxConnections: 3,
            maxMessages: 100,
            host : process.env.SMTP_HOST,
            port,
            secure : port === 465,
            auth : process.env.SMTP_USER
             ? {
                 user: process.env.SMTP_USER, 
                 pass: process.env.SMTP_PASS } 
             : undefined,
         });
        }
        return transporter;
    };

//Sends an email through SMTP,in development when SMTP_HOST is empty,mail is printed to ths console
export default async function sendEmail({
    to,
    subject,
    text,
    html,
    suppressDevBodyLog = false,
}) {  
     if (!process.env.SMTP_HOST) {   
        if (process.env.NODE_ENV === 'production') {      
             throw new Error('SMTP is not configured');   
        }     
        if (suppressDevBodyLog) {
            console.log(`\n[DEV EMAIL] To: ${to}\nSubject: ${subject}\n[Sensitive OTP content suppressed]\n`);
        } else {
            console.log(`\n[DEV EMAIL] To: ${to}\nSubject: ${subject}\n${text}\n`);
        }
        return;  
    }
    await getTransporter().sendMail({    
        from: process.env.MAIL_FROM || process.env.SMTP_USER,     
        to,    
        subject,     
        text,     
        html,   
    });
}