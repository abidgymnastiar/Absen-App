ALTER TABLE `attendance_corrections`
    MODIFY `status` ENUM('L', 'I', 'H', 'OFF', 'POT') NOT NULL;
