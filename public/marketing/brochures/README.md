# Medikno Marketing Brochures

Professional print-ready brochures for Indian doctors showcasing Medikno's AI-powered health analysis platform.

## 📋 Available Brochures

### 1. Tri-Fold Brochure (`tri-fold-brochure.html`)
- **Format**: 11" × 8.5" landscape (Letter size), folded into 3 panels
- **Pages**: 2 (front and back)
- **Best for**: Comprehensive information, medical conferences, clinic waiting rooms
- **Paper**: 100-130 GSM glossy art paper

### 2. Bi-Fold Brochure (`bi-fold-brochure.html`)
- **Format**: 11" × 8.5" landscape (Letter size), folded in half (4 panels)
- **Pages**: 2 (front and back)
- **Best for**: Professional presentations, doctor meetings, sales calls
- **Paper**: 150-200 GSM matte or glossy

### 3. One-Pager (`one-pager-brochure.html`)
- **Format**: 8.5" × 11" portrait (Letter size), single sheet front/back
- **Pages**: 2 (front and back)
- **Best for**: Quick reference, mass distribution, email attachments
- **Paper**: 80-100 GSM for handouts, 150+ GSM for premium

## 🖨️ How to Print

### Browser Print (Recommended)

1. **Open the HTML file** in Google Chrome or Firefox
2. **Press Ctrl+P (Windows) or Cmd+P (Mac)** to open print dialog
3. **Configure settings**:
   - **Paper size**: Letter (8.5" × 11")
   - **Orientation**: 
     - Landscape for tri-fold and bi-fold
     - Portrait for one-pager
   - **Margins**: None
   - **Background graphics**: Enabled (important for colors!)
   - **Scale**: 100%
4. **Choose destination**:
   - Save as PDF for digital distribution
   - Select printer for physical printing
5. **Print both sides** (duplex/2-sided printing)

### Export as PDF

1. Open HTML file in browser
2. Press Ctrl+P / Cmd+P
3. Select "Save as PDF" as destination
4. Make sure "Background graphics" is enabled
5. Save the PDF
6. Send PDF to print shop or distribute digitally

## 📐 Print Specifications

### For Professional Print Shops

**Tri-Fold Brochure:**
- Size: 11" × 8.5" (279mm × 216mm) landscape
- Folds: 2 vertical folds creating 3 panels (each ~3.67" wide)
- Paper: 100-130 GSM coated/glossy art paper
- Colors: CMYK, full color both sides
- Finish: Glossy or matte lamination (optional)

**Bi-Fold Brochure:**
- Size: 11" × 8.5" (279mm × 216mm) landscape
- Folds: 1 vertical fold creating 2 panels (each 5.5" wide)
- Paper: 150-200 GSM coated paper
- Colors: CMYK, full color both sides
- Finish: Matte or glossy

**One-Pager:**
- Size: 8.5" × 11" (216mm × 279mm) portrait
- Folds: None
- Paper: 80-100 GSM (handout) or 150+ GSM (premium)
- Colors: CMYK, full color both sides
- Finish: Optional gloss/matte

### Color Mode
- **RGB for screen viewing** (already optimized in HTML/CSS)
- **CMYK for printing** (let print shop handle conversion, or manually convert in PDF software if needed)

## 🎨 Customization

### Update Contact Information

Edit the contact details in each HTML file:

```html
<!-- Find and replace these sections -->
<p>📞 +91 98765 43210</p>
<p>📧 doctors@example.com</p>
<p>🌐 example.com</p>
```

### Change Logo

1. Replace `assets/medikno-logo.png` with your updated logo
2. Keep the same filename, or update all references in HTML files
3. Recommended: PNG format with transparent background, min 400px width

### Update Statistics

Find and update these stats in the HTML files:

```html
<span class="stat-number">500+</span>
<span class="stat-label">Active Doctors</span>
```

### Modify Colors

Edit the shared CSS file (`styles/brochure-common.css`) to change brand colors:

```css
:root {
  --color-medicine: #8b5cf6;  /* Purple for Medicine */
  --color-cosmetic: #3b82f6;  /* Blue for Cosmetic */
  --color-skin: #10b981;      /* Green for Skin */
  /* etc. */
}
```

## 📱 QR Codes

The brochures include placeholder QR codes. To add real QR codes:

1. Generate QR codes for your URLs:
   - Demo: https://example.com/demo
   - Signup: https://example.com/doctor/signup
   - Contact: https://example.com/contact

2. Use a QR code generator (e.g., qr-code-generator.com)

3. Download QR code images (PNG format, 300+ DPI)

4. Replace the placeholder text in HTML:

```html
<div class="qr-code-large">
  <img src="assets/qr-demo.png" alt="Scan for Demo">
</div>
```

## 🌏 Indian Print Shops

### Recommended Online Printing Services
- **PrintVenue**: printvenue.com
- **Vistaprint India**: vistaprint.in
- **PrintStop**: printstop.co.in
- **PrintLand**: printland.in

### Local Print Shop Instructions
1. Save brochure as PDF (using browser print)
2. Specify paper type (GSM) based on recommendations above
3. Request CMYK color mode for best results
4. Ask for sample print before bulk order
5. Specify folding instructions (tri-fold vs bi-fold)

## 💡 Usage Tips

### Tri-Fold Brochure
- **Best for**: Detailed information, trade shows, conferences
- **Distribution**: Clinic reception, medical events, mailers
- **Quantity**: Order 500-1000 for events

### Bi-Fold Brochure
- **Best for**: Professional meetings, sales presentations
- **Distribution**: Doctor-to-doctor handoffs, B2B meetings
- **Quantity**: Order 200-500 for targeted outreach

### One-Pager
- **Best for**: Quick reference, mass distribution
- **Distribution**: Email attachments, bulk mailers, leave-behinds
- **Quantity**: Order 1000+ for widespread distribution or print on-demand

## 📧 Digital Distribution

All brochures can be saved as PDF and distributed digitally:

1. **Email campaigns**: Attach PDF to doctor outreach emails
2. **Website downloads**: Host PDFs on example.com for downloads
3. **WhatsApp**: Share with doctor networks and medical groups
4. **Social media**: Post PDFs on LinkedIn, Facebook medical groups

## 🔄 Updates & Maintenance

To keep brochures current:

1. **Quarterly review**: Update statistics, testimonials, pricing
2. **Version control**: Add date/version number in footer (e.g., "Version 1.2 - Jan 2024")
3. **A/B testing**: Create variations to test messaging effectiveness
4. **Feedback loop**: Collect doctor feedback and iterate

## 🛠️ Technical Details

- **Built with**: HTML5, CSS3
- **Fonts**: Inter (Google Fonts) - loaded via CDN
- **Print optimization**: CSS `@media print` rules for perfect printing
- **Browser support**: Chrome, Firefox, Safari, Edge (modern versions)
- **No dependencies**: Pure HTML/CSS, no JavaScript required

## 📞 Support

For questions or custom brochure designs:
- Email: marketing@example.com
- Website: example.com/contact

---

**Last Updated**: January 2024  
**Version**: 1.0
