import { Transporter } from 'nodemailer';

export async function sendEmail(
    transporter: Transporter,
    recipient: string,
    subject: string,
    text: string
): Promise<void> {
    const mailOptions = {
        name: 'Dentistimo',
        from: process.env.EMAIL_ADDRESS,
        to: recipient,
        subject,
        text,
        sendmail: true,
    };

    await transporter.sendMail(mailOptions, (error) => {
        if (error) {
            return console.log(error);
        }
    });
    console.log('Email sent!');
}
