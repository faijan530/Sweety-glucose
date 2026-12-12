import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import Input from '../components/common/Input';
import Loader from '../components/common/Loader';
import { useAuth } from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/api';
import {
  fetchApprovedPatients,
  fetchDoctorRequests,
  requestPatientAccess,
} from '../services/doctor.service';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STATUS_BADGES = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  APPROVED: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  REVOKED: 'bg-rose-50 text-rose-800 ring-rose-600/20',
};

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [patientEmail, setPatientEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [patients, setPatients] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadDoctorData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [approvedList, requestList] = await Promise.all([
        fetchApprovedPatients(),
        fetchDoctorRequests(),
      ]);
      setPatients(Array.isArray(approvedList) ? approvedList : []);
      setRequests(Array.isArray(requestList) ? requestList : []);
    } catch (err) {
      setLoadError(
        getApiErrorMessage(err, 'Failed to load doctor portal data')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctorData();
  }, [loadDoctorData]);

  async function handleRequestSubmit(event) {
    event.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    const trimmedEmail = patientEmail.trim().toLowerCase();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setFieldError('Please provide a valid patient email address');
      return;
    }

    setFieldError('');
    setSubmitting(true);

    try {
      await requestPatientAccess(trimmedEmail);
      setPatientEmail('');
      setSubmitSuccess(`Access request sent to ${trimmedEmail}.`);
      await loadDoctorData();
    } catch (err) {
      setSubmitError(
        getApiErrorMessage(err, 'Failed to submit patient access request')
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5">
        <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 ring-1 ring-teal-600/15">
          Doctor Portal
        </span>
        <h1 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Welcome, Dr. {user?.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Request patient authorization and review approved patient glucose
          readings and reports.
        </p>
      </div>

      <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
            Request Patient Access
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Enter the patient&apos;s registered email address. Access is granted
            only after the patient approves your request.
          </p>
        </div>

        <ErrorMessage message={submitError} />

        {submitSuccess && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {submitSuccess}
          </div>
        )}

        <form
          onSubmit={handleRequestSubmit}
          noValidate
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <Input
              id="patient-email"
              label="Patient Email"
              type="email"
              placeholder="patient@example.com"
              value={patientEmail}
              onChange={(e) => setPatientEmail(e.target.value)}
              error={fieldError}
            />
          </div>
          <Button type="submit" disabled={submitting} className="sm:mb-0.5">
            {submitting ? 'Sending Request...' : 'Send Access Request'}
          </Button>
        </form>
      </section>

      <ErrorMessage message={loadError} />

      {loading ? (
        <Loader text="Loading assigned patients..." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                Approved Patients ({patients.length})
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Patients who have authorized you to view their glucose history.
              </p>
            </div>

            {patients.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                No approved patients yet. Send a request using the patient&apos;s
                registered email above.
              </div>
            ) : (
              <div className="space-y-3">
                {patients.map((item) => (
                  <div
                    key={item.relationshipId}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {item.patient.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.patient.email}
                      </p>
                    </div>
                    <Link to={`/doctor/patients/${item.patient.id}`}>
                      <Button size="sm">View Readings &amp; Reports</Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                Access Request Status ({requests.length})
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Track pending, approved, and revoked patient authorizations.
              </p>
            </div>

            {requests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                You have not sent any patient access requests yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {requests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {req.patient?.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {req.patient?.email}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                        STATUS_BADGES[req.status] ||
                        'bg-slate-100 text-slate-700 ring-slate-300'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
