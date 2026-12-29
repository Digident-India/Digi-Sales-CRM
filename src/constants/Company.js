/**
 * Company and bank details printed on the quotation / proforma PDF when it has none of its own.
 * Same values as the backend (helpers/invoiceDefault.helper.js): change both together.
 * The bank QR picture (assets/home/BankQr.png) belongs to this account.
 *
 * Used by: utils/SalesDocumentPdf.js
 */

export const COMPANY = {
  address:
    "Digident India Pvt Ltd, 314, Professor Colony, Near Matlani Garden, Behind Agrawal Sweets, Sapna Sangita Road, Indore, (M.P.) 452001",
  gstin: "23AAKCD9669F1ZA",
  email: "info@digident.in",
  contactNumber: "+91 9294503001",
};

export const BANK = {
  accountNo: "00840510002087",
  accountType: "Current",
  ifscCode: "UCBA0000084",
  holderName: "Digident India Private Limited",
};
