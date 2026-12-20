FROM alpine:3.24
RUN apk add --no-cache rsyslog
COPY rsyslog.conf /etc/rsyslog.conf
CMD ["rsyslogd", "-n", "-i", "/tmp/rsyslogd.pid"]
