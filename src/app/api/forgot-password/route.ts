import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-key';
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    const { email } = await req.json();

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    // 1. Verify if user exists and has the correct role
    const { data: userData, error: userError } = await supabaseAdmin
      .schema('iam')
      .from('users')
      .select('auth_user_id, role, first_name')
      .eq('email', email)
      .single();

    if (userError || !userData) {
      return NextResponse.json({ error: 'User not found or access denied.' }, { status: 404 });
    }

    if (userData.role !== 'Command Center Officer') {
      return NextResponse.json({ error: 'Access Denied: Only Command Center Officers can reset their password here.' }, { status: 403 });
    }

    if (!userData.auth_user_id) {
      return NextResponse.json({ error: 'User account is missing authentication mapping.' }, { status: 500 });
    }

    // 2. Generate a temporary password
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$*";
    let tempPassword = "RST-";
    for(let i=0; i<8; i++) {
      tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    // 3. Reset the password in Supabase Auth
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      userData.auth_user_id,
      { password: tempPassword }
    );

    if (updateError) {
      console.error("Supabase Admin Update Error:", updateError);
      return NextResponse.json({ error: 'Failed to reset password in system.' }, { status: 500 });
    }

    // 4. Send email via Nodemailer
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const mailOptions = {
      from: process.env.SMTP_FROM,
      to: email,
      subject: 'Command Center Dashboard - Password Reset',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 8px; overflow: hidden;">
          <div style="background-color: #4B0082; padding: 20px; text-align: center;">
            <h2 style="color: #ffffff; margin: 0; font-size: 20px;">COMMAND CENTER DASHBOARD</h2>
          </div>
          <div style="padding: 30px; background-color: #ffffff;">
            <h3 style="color: #111827; margin-top: 0;">Password Reset Complete</h3>
            <p style="color: #4B5563; line-height: 1.6;">Hello ${userData.first_name},</p>
            <p style="color: #4B5563; line-height: 1.6;">Your password for the Command Center Dashboard has been successfully reset. Please use the following temporary password to log in.</p>
            
            <div style="background-color: #F3F4F6; padding: 15px; border-radius: 6px; margin: 25px 0; text-align: center;">
              <span style="font-family: monospace; font-size: 24px; font-weight: bold; color: #4B0082; letter-spacing: 2px;">
                ${tempPassword}
              </span>
            </div>
            
            <p style="color: #4B5563; line-height: 1.6; font-size: 14px;">For security reasons, we strongly recommend changing this password immediately after logging in.</p>
          </div>
          <div style="background-color: #F9FAFB; padding: 15px; text-align: center; border-top: 1px solid #E5E7EB;">
            <p style="color: #9CA3AF; font-size: 12px; margin: 0;">© 2026 CJMN Technologies</p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);

    return NextResponse.json({ success: true, message: 'Password reset successful. Check your email.' });
  } catch (error: any) {
    console.error("Forgot Password Error:", error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
