
-- Create bursar helper function FIRST
CREATE OR REPLACE FUNCTION public.is_school_bursar(_user_id uuid, _school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND school_id = _school_id AND role = 'bursar'::app_role)
$$;

CREATE OR REPLACE FUNCTION public.generate_journal_number(_school_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE seq_num integer; j_num text;
BEGIN
  SELECT COUNT(*) + 1 INTO seq_num FROM public.journal_entries WHERE school_id = _school_id;
  j_num := 'JE-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(seq_num::TEXT, 4, '0');
  RETURN j_num;
END; $$;

-- Chart of Accounts
CREATE TABLE public.chart_of_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  account_code text NOT NULL, account_name text NOT NULL, account_type text NOT NULL,
  parent_id uuid REFERENCES public.chart_of_accounts(id),
  description text, is_system boolean NOT NULL DEFAULT false, is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(school_id, account_code)
);
ALTER TABLE public.chart_of_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins bursars manage coa" ON public.chart_of_accounts FOR ALL USING (is_school_admin(auth.uid(), school_id) OR is_school_bursar(auth.uid(), school_id));
CREATE POLICY "Members view coa" ON public.chart_of_accounts FOR SELECT USING (belongs_to_school(auth.uid(), school_id));
CREATE POLICY "Super manage coa" ON public.chart_of_accounts FOR ALL USING (is_superuser(auth.uid()));

-- Journal Entries
CREATE TABLE public.journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  entry_number text, entry_date date NOT NULL DEFAULT CURRENT_DATE, description text NOT NULL,
  source_type text, source_id uuid, is_posted boolean NOT NULL DEFAULT true, is_reversed boolean NOT NULL DEFAULT false,
  created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins bursars manage je" ON public.journal_entries FOR ALL USING (is_school_admin(auth.uid(), school_id) OR is_school_bursar(auth.uid(), school_id));
CREATE POLICY "Members view je" ON public.journal_entries FOR SELECT USING (belongs_to_school(auth.uid(), school_id));
CREATE POLICY "Super manage je" ON public.journal_entries FOR ALL USING (is_superuser(auth.uid()));

-- Journal Entry Lines
CREATE TABLE public.journal_entry_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_entry_id uuid NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.chart_of_accounts(id),
  debit numeric NOT NULL DEFAULT 0, credit numeric NOT NULL DEFAULT 0,
  description text, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.journal_entry_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Manage jel" ON public.journal_entry_lines FOR ALL USING (EXISTS (SELECT 1 FROM journal_entries je WHERE je.id = journal_entry_lines.journal_entry_id AND (is_school_admin(auth.uid(), je.school_id) OR is_school_bursar(auth.uid(), je.school_id))));
CREATE POLICY "View jel" ON public.journal_entry_lines FOR SELECT USING (EXISTS (SELECT 1 FROM journal_entries je WHERE je.id = journal_entry_lines.journal_entry_id AND belongs_to_school(auth.uid(), je.school_id)));
CREATE POLICY "Super jel" ON public.journal_entry_lines FOR ALL USING (is_superuser(auth.uid()));

-- Expense Categories
CREATE TABLE public.expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name text NOT NULL, description text, account_id uuid REFERENCES public.chart_of_accounts(id),
  is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Manage ec" ON public.expense_categories FOR ALL USING (is_school_admin(auth.uid(), school_id) OR is_school_bursar(auth.uid(), school_id));
CREATE POLICY "Super ec" ON public.expense_categories FOR ALL USING (is_superuser(auth.uid()));

-- Expenses
CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.expense_categories(id),
  amount numeric NOT NULL, expense_date date NOT NULL DEFAULT CURRENT_DATE, description text NOT NULL,
  vendor text, payment_method text NOT NULL DEFAULT 'cash', receipt_reference text,
  recorded_by uuid NOT NULL, approved_by uuid, status text NOT NULL DEFAULT 'recorded', notes text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Manage exp" ON public.expenses FOR ALL USING (is_school_admin(auth.uid(), school_id) OR is_school_bursar(auth.uid(), school_id));
CREATE POLICY "Super exp" ON public.expenses FOR ALL USING (is_superuser(auth.uid()));

-- Suppliers
CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name text NOT NULL, contact_person text, phone text, email text, address text, category text,
  balance numeric NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Manage sup" ON public.suppliers FOR ALL USING (is_school_admin(auth.uid(), school_id) OR is_school_bursar(auth.uid(), school_id));
CREATE POLICY "Super sup" ON public.suppliers FOR ALL USING (is_superuser(auth.uid()));

-- Supplier Payments
CREATE TABLE public.supplier_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id),
  amount numeric NOT NULL, payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text NOT NULL DEFAULT 'cash', reference_number text, description text, invoice_number text,
  recorded_by uuid NOT NULL, status text NOT NULL DEFAULT 'paid',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.supplier_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Manage sp" ON public.supplier_payments FOR ALL USING (is_school_admin(auth.uid(), school_id) OR is_school_bursar(auth.uid(), school_id));
CREATE POLICY "Super sp" ON public.supplier_payments FOR ALL USING (is_superuser(auth.uid()));

-- Payroll Records
CREATE TABLE public.payroll_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES public.teachers(id),
  employee_name text NOT NULL, employee_type text NOT NULL DEFAULT 'teaching',
  basic_salary numeric NOT NULL DEFAULT 0, allowances numeric NOT NULL DEFAULT 0,
  deductions numeric NOT NULL DEFAULT 0, net_salary numeric NOT NULL DEFAULT 0,
  payment_month text NOT NULL, payment_date date, payment_method text NOT NULL DEFAULT 'bank_transfer',
  reference_number text, status text NOT NULL DEFAULT 'pending', recorded_by uuid NOT NULL, notes text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payroll_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Manage pr" ON public.payroll_records FOR ALL USING (is_school_admin(auth.uid(), school_id) OR is_school_bursar(auth.uid(), school_id));
CREATE POLICY "Super pr" ON public.payroll_records FOR ALL USING (is_superuser(auth.uid()));

-- Income Records
CREATE TABLE public.income_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  income_type text NOT NULL, amount numeric NOT NULL, income_date date NOT NULL DEFAULT CURRENT_DATE,
  description text NOT NULL, payer_name text, student_id uuid REFERENCES public.students(id),
  payment_method text NOT NULL DEFAULT 'cash', receipt_number text,
  recorded_by uuid NOT NULL, term_id uuid REFERENCES public.academic_terms(id),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.income_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Manage ir" ON public.income_records FOR ALL USING (is_school_admin(auth.uid(), school_id) OR is_school_bursar(auth.uid(), school_id));
CREATE POLICY "Super ir" ON public.income_records FOR ALL USING (is_superuser(auth.uid()));

-- Auto journal triggers
CREATE OR REPLACE FUNCTION public.auto_journal_from_payment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cash_id uuid; recv_id uuid; je_id uuid;
BEGIN
  SELECT id INTO cash_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '1001' AND is_active = true LIMIT 1;
  SELECT id INTO recv_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '1200' AND is_active = true LIMIT 1;
  IF cash_id IS NOT NULL AND recv_id IS NOT NULL THEN
    INSERT INTO journal_entries (school_id, entry_number, entry_date, description, source_type, source_id, created_by)
    VALUES (NEW.school_id, generate_journal_number(NEW.school_id), NEW.payment_date, 'Fee payment - Receipt: ' || COALESCE(NEW.receipt_number, 'N/A'), 'payment', NEW.id, NEW.recorded_by) RETURNING id INTO je_id;
    INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description) VALUES
      (je_id, cash_id, NEW.amount, 0, 'Cash received'), (je_id, recv_id, 0, NEW.amount, 'Student fee payment');
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_auto_journal_payment AFTER INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.auto_journal_from_payment();

CREATE OR REPLACE FUNCTION public.auto_journal_from_expense()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cash_id uuid; exp_id uuid; je_id uuid;
BEGIN
  SELECT id INTO cash_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '1001' AND is_active = true LIMIT 1;
  IF NEW.category_id IS NOT NULL THEN SELECT account_id INTO exp_id FROM expense_categories WHERE id = NEW.category_id; END IF;
  IF exp_id IS NULL THEN SELECT id INTO exp_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '5000' AND is_active = true LIMIT 1; END IF;
  IF cash_id IS NOT NULL AND exp_id IS NOT NULL THEN
    INSERT INTO journal_entries (school_id, entry_number, entry_date, description, source_type, source_id, created_by)
    VALUES (NEW.school_id, generate_journal_number(NEW.school_id), NEW.expense_date, 'Expense: ' || NEW.description, 'expense', NEW.id, NEW.recorded_by) RETURNING id INTO je_id;
    INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description) VALUES
      (je_id, exp_id, NEW.amount, 0, NEW.description), (je_id, cash_id, 0, NEW.amount, 'Cash payment');
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_auto_journal_expense AFTER INSERT ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.auto_journal_from_expense();

CREATE OR REPLACE FUNCTION public.auto_journal_from_supplier_payment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cash_id uuid; pay_id uuid; je_id uuid;
BEGIN
  SELECT id INTO cash_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '1001' AND is_active = true LIMIT 1;
  SELECT id INTO pay_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '2100' AND is_active = true LIMIT 1;
  IF cash_id IS NOT NULL AND pay_id IS NOT NULL THEN
    INSERT INTO journal_entries (school_id, entry_number, entry_date, description, source_type, source_id, created_by)
    VALUES (NEW.school_id, generate_journal_number(NEW.school_id), NEW.payment_date, 'Supplier payment: ' || COALESCE(NEW.description, 'N/A'), 'supplier_payment', NEW.id, NEW.recorded_by) RETURNING id INTO je_id;
    INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description) VALUES
      (je_id, pay_id, NEW.amount, 0, 'Supplier payment'), (je_id, cash_id, 0, NEW.amount, 'Cash paid');
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_auto_journal_supplier_payment AFTER INSERT ON public.supplier_payments FOR EACH ROW EXECUTE FUNCTION public.auto_journal_from_supplier_payment();

CREATE OR REPLACE FUNCTION public.auto_journal_from_payroll()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cash_id uuid; sal_id uuid; je_id uuid;
BEGIN
  IF NEW.status = 'paid' THEN
    SELECT id INTO cash_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '1001' AND is_active = true LIMIT 1;
    SELECT id INTO sal_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '5100' AND is_active = true LIMIT 1;
    IF cash_id IS NOT NULL AND sal_id IS NOT NULL THEN
      INSERT INTO journal_entries (school_id, entry_number, entry_date, description, source_type, source_id, created_by)
      VALUES (NEW.school_id, generate_journal_number(NEW.school_id), COALESCE(NEW.payment_date, CURRENT_DATE), 'Salary: ' || NEW.employee_name || ' - ' || NEW.payment_month, 'payroll', NEW.id, NEW.recorded_by) RETURNING id INTO je_id;
      INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description) VALUES
        (je_id, sal_id, NEW.net_salary, 0, 'Salary expense'), (je_id, cash_id, 0, NEW.net_salary, 'Salary payment');
    END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_auto_journal_payroll AFTER INSERT OR UPDATE ON public.payroll_records FOR EACH ROW EXECUTE FUNCTION public.auto_journal_from_payroll();

CREATE OR REPLACE FUNCTION public.auto_journal_from_income()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cash_id uuid; inc_id uuid; je_id uuid; target_code text;
BEGIN
  SELECT id INTO cash_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = '1001' AND is_active = true LIMIT 1;
  target_code := CASE NEW.income_type WHEN 'boarding' THEN '4002' WHEN 'transport' THEN '4003' WHEN 'donation' THEN '4011' WHEN 'fine' THEN '4012' ELSE '4010' END;
  SELECT id INTO inc_id FROM chart_of_accounts WHERE school_id = NEW.school_id AND account_code = target_code AND is_active = true LIMIT 1;
  IF cash_id IS NOT NULL AND inc_id IS NOT NULL THEN
    INSERT INTO journal_entries (school_id, entry_number, entry_date, description, source_type, source_id, created_by)
    VALUES (NEW.school_id, generate_journal_number(NEW.school_id), NEW.income_date, 'Income: ' || NEW.description, 'income', NEW.id, NEW.recorded_by) RETURNING id INTO je_id;
    INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description) VALUES
      (je_id, cash_id, NEW.amount, 0, 'Cash received'), (je_id, inc_id, 0, NEW.amount, NEW.description);
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_auto_journal_income AFTER INSERT ON public.income_records FOR EACH ROW EXECUTE FUNCTION public.auto_journal_from_income();

-- Initialize chart of accounts function
CREATE OR REPLACE FUNCTION public.initialize_chart_of_accounts(_school_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM chart_of_accounts WHERE school_id = _school_id) THEN RETURN; END IF;
  INSERT INTO chart_of_accounts (school_id, account_code, account_name, account_type, is_system, description) VALUES
    (_school_id, '1000', 'Assets', 'asset', true, 'All assets'),
    (_school_id, '1001', 'Cash on Hand', 'asset', true, 'Physical cash'),
    (_school_id, '1002', 'Bank Account', 'asset', true, 'Bank deposits'),
    (_school_id, '1200', 'Accounts Receivable - Fees', 'asset', true, 'Outstanding student fees'),
    (_school_id, '1300', 'Prepaid Expenses', 'asset', false, 'Expenses paid in advance'),
    (_school_id, '2000', 'Liabilities', 'liability', true, 'All liabilities'),
    (_school_id, '2100', 'Accounts Payable', 'liability', true, 'Amounts owed to suppliers'),
    (_school_id, '2200', 'Fees Received in Advance', 'liability', false, 'Student fees paid ahead'),
    (_school_id, '2300', 'Salaries Payable', 'liability', false, 'Outstanding salary obligations'),
    (_school_id, '4000', 'Income', 'income', true, 'All income'),
    (_school_id, '4001', 'Tuition Fees', 'income', true, 'Student tuition fees'),
    (_school_id, '4002', 'Boarding Fees', 'income', false, 'Boarding student charges'),
    (_school_id, '4003', 'Transport Fees', 'income', false, 'Transport service income'),
    (_school_id, '4004', 'Registration Fees', 'income', false, 'New student registration'),
    (_school_id, '4005', 'Examination Fees', 'income', false, 'Examination charges'),
    (_school_id, '4006', 'Library Fees', 'income', false, 'Library charges'),
    (_school_id, '4010', 'Other Income', 'income', false, 'Miscellaneous income'),
    (_school_id, '4011', 'Donations', 'income', false, 'Donations received'),
    (_school_id, '4012', 'Fines & Penalties', 'income', false, 'Student fines'),
    (_school_id, '5000', 'General Expenses', 'expense', true, 'General operational expenses'),
    (_school_id, '5100', 'Salaries & Wages', 'expense', true, 'Staff salary payments'),
    (_school_id, '5200', 'Utilities', 'expense', false, 'Water, electricity, internet'),
    (_school_id, '5300', 'Supplies & Materials', 'expense', false, 'Teaching and office supplies'),
    (_school_id, '5400', 'Maintenance & Repairs', 'expense', false, 'Building and equipment maintenance'),
    (_school_id, '5500', 'Transport Expenses', 'expense', false, 'Vehicle fuel, maintenance'),
    (_school_id, '5600', 'Food & Catering', 'expense', false, 'Boarding and event meals'),
    (_school_id, '5700', 'Insurance', 'expense', false, 'Insurance premiums'),
    (_school_id, '5800', 'Printing & Stationery', 'expense', false, 'Printing and stationery costs'),
    (_school_id, '5900', 'Miscellaneous Expenses', 'expense', false, 'Other expenses'),
    (_school_id, '3000', 'Equity', 'equity', true, 'Owner equity'),
    (_school_id, '3001', 'Opening Balance', 'equity', true, 'Opening balance equity'),
    (_school_id, '3002', 'Retained Surplus', 'equity', false, 'Accumulated surplus');
END; $$;

-- Updated_at triggers
CREATE TRIGGER update_chart_of_accounts_updated_at BEFORE UPDATE ON public.chart_of_accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_journal_entries_updated_at BEFORE UPDATE ON public.journal_entries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_expense_categories_updated_at BEFORE UPDATE ON public.expense_categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_suppliers_updated_at BEFORE UPDATE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_supplier_payments_updated_at BEFORE UPDATE ON public.supplier_payments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_payroll_records_updated_at BEFORE UPDATE ON public.payroll_records FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_income_records_updated_at BEFORE UPDATE ON public.income_records FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX idx_journal_entries_school_date ON public.journal_entries(school_id, entry_date DESC);
CREATE INDEX idx_journal_entries_source ON public.journal_entries(source_type, source_id);
CREATE INDEX idx_journal_entry_lines_entry ON public.journal_entry_lines(journal_entry_id);
CREATE INDEX idx_journal_entry_lines_account ON public.journal_entry_lines(account_id);
CREATE INDEX idx_expenses_school_date ON public.expenses(school_id, expense_date DESC);
CREATE INDEX idx_payroll_school_month ON public.payroll_records(school_id, payment_month);
CREATE INDEX idx_income_records_school_date ON public.income_records(school_id, income_date DESC);
CREATE INDEX idx_supplier_payments_supplier ON public.supplier_payments(supplier_id);
