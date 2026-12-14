package br.com.annapetsitter.panel.repository;

import br.com.annapetsitter.panel.model.AppointmentStatus;
import br.com.annapetsitter.panel.model.CareAppointment;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CareAppointmentRepository extends JpaRepository<CareAppointment, Long> {

    @EntityGraph(attributePaths = "pet")
    List<CareAppointment> findAllByServiceDateBetweenOrderByServiceDateAscStartTimeAsc(
            LocalDate startDate, LocalDate endDate
    );

    @EntityGraph(attributePaths = "pet")
    List<CareAppointment> findAllByPetIdOrderByServiceDateAscStartTimeAsc(Long petId);

    @EntityGraph(attributePaths = "pet")
    List<CareAppointment> findAllByServiceDateAndStatusNot(LocalDate serviceDate, AppointmentStatus status);

    List<CareAppointment> findAllBySeriesIdAndServiceDateGreaterThanEqual(String seriesId, LocalDate fromDate);
}
