import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../services/api';
import {
  approveDoctorRequest,
  fetchPatientDoctorRequests,
  rejectDoctorRequest,
  revokeDoctorAccess,
} from '../../services/doctor.service';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import Loader from '../common/Loader';

export default function DoctorAccessPanel() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPatientDoctorRequests();
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load doctor access requests'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function handleApprove(requestId) {
    setBusyId(requestId);
    setError('');
    setStatusMessage('');
    try {
      await approveDoctorRequest(requestId);
      setStatusMessage('Doctor access approved.');
      await loadRequests();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to approve doctor request'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(requestId) {
    setBusyId(requestId);
    setError('');
    setStatusMessage('');
    try {
      await rejectDoctorRequest(requestId);
      setStatusMessage('Doctor request rejected.');
      await loadRequests();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to reject doctor request'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevoke(doctorId) {
    setBusyId(doctorId);
    setError('');
    setStatusMessage('');
    try {
      await revokeDoctorAccess(doctorId);
      setStatusMessage('Doctor access revoked.');
      await loadRequests();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to revoke doctor access'));
    } finally {
      setBusyId(null);
    }
  }

  const pendingRequests = requests.filter((item) => item.status === 'PENDING');
  const approvedDoctors = requests.filter((item) => item.status === 'APPROVED');

  return (
    <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 space-y-5">
      <div>
        <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
          Doctor Access Management
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          Review incoming care requests and manage doctors authorized to view
          your glucose logs.
        </p>
      </div>

      <ErrorMessage message={error} />

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {statusMessage}
        </div>
      )}

      {loading ? (
        <Loader text="Loading doctor access status..." />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-800">
              Pending Doctor Requests ({pendingRequests.length})
            </h3>
            {pendingRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500">
                No pending doctor access requests.
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {req.doctor?.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {req.doctor?.email}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleApprove(req.id)}
                        disabled={busyId === req.id}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleReject(req.id)}
                        disabled={busyId === req.id}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-800">
              Connected Doctors ({approvedDoctors.length})
            </h3>
            {approvedDoctors.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500">
                No doctors currently have access to your readings.
              </div>
            ) : (
              <div className="space-y-2.5">
                {approvedDoctors.map((rel) => (
                  <div
                    key={rel.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {rel.doctor?.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {rel.doctor?.email}
                      </p>
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleRevoke(rel.doctorId)}
                      disabled={busyId === rel.doctorId}
                    >
                      Revoke Access
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
